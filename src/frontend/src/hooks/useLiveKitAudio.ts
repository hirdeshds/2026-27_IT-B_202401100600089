"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ConnectionState,
  DisconnectReason,
  Room,
  RoomEvent,
  Track,
} from "livekit-client";
import { apiRequest } from "@/lib/api";

export type LiveKitStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "error";

export type MicPermissionState = "prompt" | "granted" | "denied" | "unsupported";

interface LiveKitTokenResponse {
  url: string;
  token: string;
  room_name: string;
  identity: string;
  expires_at: string;
  ttl_seconds: number;
}

function mapMediaError(err: unknown): {
  permission: MicPermissionState;
  message: string;
} {
  const name = err instanceof Error ? err.name : "";
  const msg = err instanceof Error ? err.message : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return {
      permission: "denied",
      message:
        "Microphone access was denied. Allow microphone permission in your browser settings or type your answers below.",
    };
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return {
      permission: "denied",
      message: "No microphone device was detected. Connect a microphone or continue in text mode.",
    };
  }
  if (name === "NotSupportedError" || name === "SecurityError") {
    return {
      permission: "unsupported",
      message: "Microphone capture requires a secure HTTPS connection and supported browser.",
    };
  }
  return {
    permission: "prompt",
    message: msg || "Unable to connect to the LiveKit audio room. Please try again.",
  };
}

export function useLiveKitAudio(sessionId: string | null, isDemo: boolean) {
  const roomRef = useRef<Room | null>(null);
  const connectingRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const [roomInstance, setRoomInstance] = useState<Room | null>(null);
  const [status, setStatus] = useState<LiveKitStatus>("idle");
  const [micEnabled, setMicEnabled] = useState(false);
  const [micPermission, setMicPermission] = useState<MicPermissionState>("prompt");
  const [audioLevel, setAudioLevel] = useState(0);
  const [roomName, setRoomName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(
    (mediaTrack: MediaStreamTrack) => {
      stopAudioMeter();
      if (typeof window === "undefined") return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        const stream = new MediaStream([mediaTrack]);
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        audioCtxRef.current = ctx;

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!audioCtxRef.current) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / Math.max(1, data.length);
          setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        // Metering is optional; do not fail audio publishing if Web Audio analyser fails.
      }
    },
    [stopAudioMeter]
  );

  const cleanupRoom = useCallback(
    async (nextStatus: LiveKitStatus = "disconnected") => {
      stopAudioMeter();
      const activeRoom = roomRef.current;
      roomRef.current = null;
      setRoomInstance(null);
      connectingRef.current = false;
      setMicEnabled(false);

      if (activeRoom) {
        try {
          await activeRoom.disconnect(true);
        } catch {
          // Ignore disconnect errors during teardown
        }
      }
      setStatus(nextStatus);
    },
    [stopAudioMeter]
  );

  const connect = useCallback(async () => {
    if (isDemo) {
      setError("LiveKit Cloud audio is disabled in demo preview mode.");
      return;
    }
    if (!sessionId || connectingRef.current || roomRef.current) {
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicPermission("unsupported");
      setStatus("error");
      setError("Your browser does not support WebRTC microphone capture.");
      return;
    }

    connectingRef.current = true;
    setStatus("connecting");
    setError(null);

    try {
      const tokenPayload = await apiRequest<LiveKitTokenResponse>("/api/livekit/token", {
        method: "POST",
        body: JSON.stringify({ session_id: sessionId }),
      });

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
      });

      room.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
        if (state === ConnectionState.Connected) {
          setStatus("connected");
        } else if (state === ConnectionState.Reconnecting) {
          setStatus("reconnecting");
        } else if (state === ConnectionState.Disconnected) {
          setStatus("disconnected");
        }
      });

      room.on(RoomEvent.Reconnecting, () => {
        setStatus("reconnecting");
      });

      room.on(RoomEvent.Reconnected, () => {
        setStatus("connected");
        setError(null);
      });

      room.on(RoomEvent.Disconnected, (reason?: DisconnectReason) => {
        stopAudioMeter();
        roomRef.current = null;
        setRoomInstance(null);
        setMicEnabled(false);
        setStatus("disconnected");
        if (
          reason !== undefined &&
          reason !== DisconnectReason.CLIENT_INITIATED
        ) {
          setError("Disconnected from LiveKit audio room. You can reconnect or continue in text mode.");
        }
      });

      room.on(RoomEvent.MediaDevicesError, (err: Error) => {
        const mapped = mapMediaError(err);
        setMicPermission(mapped.permission);
        setError(mapped.message);
      });

      await room.connect(tokenPayload.url, tokenPayload.token, {
        autoSubscribe: true,
      });

      roomRef.current = room;
      setRoomInstance(room);
      setRoomName(tokenPayload.room_name);

      try {
        await room.localParticipant.setMicrophoneEnabled(true);
        setMicPermission("granted");
        setMicEnabled(true);

        const micPub = room.localParticipant.getTrackPublication(Track.Source.Microphone);
        const mediaTrack = micPub?.track?.mediaStreamTrack;
        if (mediaTrack) {
          startAudioMeter(mediaTrack);
        }
      } catch (micErr) {
        const mapped = mapMediaError(micErr);
        setMicPermission(mapped.permission);
        setError(mapped.message);
        await cleanupRoom("error");
        return;
      }

      setStatus("connected");
    } catch (err) {
      const mapped = mapMediaError(err);
      setStatus("error");
      setError(mapped.message);
      await cleanupRoom("error");
    } finally {
      connectingRef.current = false;
    }
  }, [cleanupRoom, isDemo, sessionId, startAudioMeter, stopAudioMeter]);

  const toggleMic = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const nextEnabled = !micEnabled;
    try {
      await room.localParticipant.setMicrophoneEnabled(nextEnabled);
      setMicEnabled(nextEnabled);
      if (nextEnabled) {
        const micPub = room.localParticipant.getTrackPublication(Track.Source.Microphone);
        const mediaTrack = micPub?.track?.mediaStreamTrack;
        if (mediaTrack) startAudioMeter(mediaTrack);
      } else {
        stopAudioMeter();
      }
    } catch (err) {
      const mapped = mapMediaError(err);
      setMicPermission(mapped.permission);
      setError(mapped.message);
    }
  }, [micEnabled, startAudioMeter, stopAudioMeter]);

  const disconnect = useCallback(async () => {
    await cleanupRoom("disconnected");
  }, [cleanupRoom]);

  useEffect(() => {
    return () => {
      void cleanupRoom("disconnected");
    };
  }, [cleanupRoom]);

  return {
    room: roomInstance,
    status,
    micEnabled,
    micPermission,
    audioLevel,
    roomName,
    error,
    connect,
    toggleMic,
    disconnect,
  };
}
