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
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const startingRef = useRef(false);

  const [status, setStatus] = useState<WebRTCStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [hasRemotePeer, setHasRemotePeer] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);

  const stopMedia = useCallback(() => {
    startingRef.current = false;
    pendingCandidatesRef.current = [];

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    analyserRef.current = null;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // Ignore close errors
      }
      pcRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore ws close errors
      }
      wsRef.current = null;
    }

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }

    setHasRemotePeer(false);
    setAudioLevel(0);
    setStatus("idle");
  }, []);

  const startCall = useCallback(async () => {
    if (!sessionId || startingRef.current || pcRef.current) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setError("Your browser does not support WebRTC camera and microphone access.");
      return;
    }

    startingRef.current = true;
    setStatus("requesting-media");
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      setCameraEnabled(true);
      setMicEnabled(true);

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      // Real-time audio level meter via Web Audio API
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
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
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / Math.max(1, data.length);
          setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }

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

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          setStatus("peer-connected");
        } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
          setHasRemotePeer(false);
          if (streamRef.current) setStatus("ready");
        }
      };

      const token = getAuthToken();
      if (!token || sessionId === "demo-preview") {
        startingRef.current = false;
        setStatus("ready");
        return;
      }

      const apiBase =
        process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";
      const wsBase = apiBase.replace(/^http/, "ws");
      const ws = new WebSocket(`${wsBase}/ws/webrtc/${sessionId}`);
      wsRef.current = ws;

      const flushPendingCandidates = async () => {
        while (pendingCandidatesRef.current.length > 0) {
          const cand = pendingCandidatesRef.current.shift();
          if (cand && pc.signalingState !== "closed") {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
        }
      };

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: "auth", token }));
      };

      pc.onicecandidate = (e) => {
        if (e.candidate && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ice-candidate", candidate: e.candidate }));
        }
      };

      ws.onmessage = async (event) => {
        if (pc.signalingState === "closed") return;
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "peer-joined") {
            if (pc.signalingState !== "stable") return;
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            ws.send(JSON.stringify({ type: "offer", sdp: offer }));
          } else if (msg.type === "offer") {
            if (pc.signalingState !== "stable") return;
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            await flushPendingCandidates();
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            ws.send(JSON.stringify({ type: "answer", sdp: answer }));
          } else if (msg.type === "answer") {
            if (pc.signalingState !== "have-local-offer") return;
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            await flushPendingCandidates();
          } else if (msg.type === "ice-candidate" && msg.candidate) {
            if (pc.remoteDescription) {
              await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
            } else {
              pendingCandidatesRef.current.push(msg.candidate);
            }
          } else if (msg.type === "peer-left") {
            setHasRemotePeer(false);
            setStatus("ready");
          }
        } catch {
          // Ignore stale or out-of-order signaling frames
        }
      };

      ws.onerror = () => {
        // Local media remains active even if peer signaling is unreachable
      };

      startingRef.current = false;
      setStatus("ready");
    } catch (err) {
      startingRef.current = false;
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

  const toggleCamera = useCallback(() => {
    const next = !cameraEnabled;
    streamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setCameraEnabled(next);
  }, [cameraEnabled]);

  const toggleMic = useCallback(() => {
    const next = !micEnabled;
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicEnabled(next);
  }, [micEnabled]);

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
