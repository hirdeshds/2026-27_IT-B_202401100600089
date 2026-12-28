"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest, getAuthToken } from "@/lib/api";

export type WebRTCStatus =
  | "idle"
  | "requesting-media"
  | "ready"
  | "peer-connected"
  | "error";

export function useWebRTC(sessionId: string | null) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);

  const [status, setStatus] = useState<WebRTCStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [hasRemotePeer, setHasRemotePeer] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);

  const stopMedia = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
    wsRef.current?.close();
    wsRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
  }, []);

  const startCall = useCallback(async () => {
    if (!sessionId) return;
    setStatus("requesting-media");
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      streamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      // Real-time audio level meter via Web Audio API
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      analyserRef.current = analyser;
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / Math.max(1, data.length);
        setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();

      // Fetch ICE servers from FastAPI backend
      let iceServers: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];
      try {
        const iceRes = await apiRequest<{ iceServers: RTCIceServer[] }>(
          "/api/webrtc/ice-servers"
        );
        if (iceRes.iceServers?.length) iceServers = iceRes.iceServers;
      } catch {
        // Fallback to default STUN if offline
      }

      const pc = new RTCPeerConnection({ iceServers });
      pcRef.current = pc;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (event) => {
        if (remoteVideoRef.current && event.streams[0]) {
          remoteVideoRef.current.srcObject = event.streams[0];
          setHasRemotePeer(true);
          setStatus("peer-connected");
        }
      };

      const token = getAuthToken();
      if (!token || sessionId === "demo-preview") {
        setStatus("ready");
        return;
      }

      const apiBase =
        process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";
      const wsBase = apiBase.replace(/^http/, "ws");
      const ws = new WebSocket(`${wsBase}/ws/webrtc/${sessionId}`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: "auth", token }));
      };

      pc.onicecandidate = (e) => {
        if (e.candidate && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ice-candidate", candidate: e.candidate }));
        }
      };

      ws.onmessage = async (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === "peer-joined") {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          ws.send(JSON.stringify({ type: "offer", sdp: offer }));
        } else if (msg.type === "offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          ws.send(JSON.stringify({ type: "answer", sdp: answer }));
        } else if (msg.type === "answer") {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        } else if (msg.type === "ice-candidate" && msg.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        } else if (msg.type === "peer-left") {
          setHasRemotePeer(false);
          setStatus("ready");
        }
      };

      setStatus("ready");
    } catch (err) {
      setStatus("error");
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setError("Camera or microphone permission was denied. You can continue using text responses.");
      } else if (name === "NotFoundError") {
        setError("No camera or microphone was found on this device. You can continue using text responses.");
      } else {
        setError("Could not start video call. You can continue using text responses.");
      }
    }
  }, [sessionId]);

  useEffect(() => {
    return () => {
      stopMedia();
    };
  }, [stopMedia]);

  const toggleCamera = () => {
    const next = !cameraEnabled;
    streamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setCameraEnabled(next);
  };

  const toggleMic = () => {
    const next = !micEnabled;
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicEnabled(next);
  };

  const attachLocalVideo = useCallback((el: HTMLVideoElement | null) => {
    localVideoRef.current = el;
    if (el && streamRef.current) {
      el.srcObject = streamRef.current;
    }
  }, []);

  const attachRemoteVideo = useCallback((el: HTMLVideoElement | null) => {
    remoteVideoRef.current = el;
  }, []);

  return {
    attachLocalVideo,
    attachRemoteVideo,
    status,
    error,
    cameraEnabled,
    micEnabled,
    hasRemotePeer,
    audioLevel,
    startCall,
    stopMedia,
    toggleCamera,
    toggleMic,
  };
}
