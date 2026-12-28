"use client";

import React from "react";
import { RoomAudioRenderer, RoomContext } from "@livekit/components-react";
import "@livekit/components-styles";
import { Mic, MicOff, PhoneOff, Radio, RefreshCw, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { LiveKitStatus, MicPermissionState } from "@/hooks/useLiveKitAudio";
import type { Room } from "livekit-client";

interface LiveKitAudioRoomProps {
  room: Room | null;
  status: LiveKitStatus;
  micEnabled: boolean;
  micPermission: MicPermissionState;
  audioLevel: number;
  roomName: string | null;
  error: string | null;
  isDemo: boolean;
  onConnect: () => void;
  onToggleMic: () => void;
  onDisconnect: () => void;
}

const STATUS_BADGE: Record<
  LiveKitStatus,
  { label: string; variant: "success" | "warning" | "neutral" | "indigo" }
> = {
  idle: { label: "Audio Room Ready", variant: "neutral" },
  connecting: { label: "Connecting LiveKit...", variant: "indigo" },
  connected: { label: "LiveKit Audio Live", variant: "success" },
  reconnecting: { label: "Reconnecting Audio...", variant: "warning" },
  disconnected: { label: "Audio Disconnected", variant: "neutral" },
  error: { label: "Audio Unavailable", variant: "warning" },
};

export function LiveKitAudioRoom({
  room,
  status,
  micEnabled,
  micPermission,
  audioLevel,
  roomName,
  error,
  isDemo,
  onConnect,
  onToggleMic,
  onDisconnect,
}: LiveKitAudioRoomProps) {
  const badge = STATUS_BADGE[status];
  const isConnected = status === "connected" || status === "reconnecting";

  return (
    <div
      className="lk-room-container rounded-xl border border-border bg-surface-muted/40 p-4 space-y-3"
      data-lk-theme="default"
    >
      {room && (
        <RoomContext.Provider value={room}>
          <RoomAudioRenderer />
        </RoomContext.Provider>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant={badge.variant}>
            <Radio className="h-3 w-3" />
            {badge.label}
          </Badge>
          {roomName && isConnected && (
            <span className="text-[11px] font-mono text-muted-foreground">
              {roomName}
            </span>
          )}
        </div>

        <span className="text-[11px] font-mono text-muted-foreground">
          {isConnected
            ? micEnabled
              ? `Mic Live (${audioLevel}%)`
              : "Mic Muted"
            : micPermission === "denied"
            ? "Permission Denied"
            : micPermission === "unsupported"
            ? "Unsupported Browser"
            : "Standby"}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-warning mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!isConnected ? (
          <Button
            type="button"
            size="sm"
            variant="primary"
            disabled={isDemo || status === "connecting"}
            loading={status === "connecting"}
            leftIcon={<Mic className="h-3.5 w-3.5" />}
            onClick={onConnect}
          >
            {isDemo
              ? "LiveKit Disabled in Demo"
              : status === "disconnected" || status === "error"
              ? "Reconnect Audio Room"
              : "Connect Audio Room"}
          </Button>
        ) : (
          <>
            <Button
              type="button"
              size="sm"
              variant={micEnabled ? "outline" : "secondary"}
              leftIcon={
                micEnabled ? (
                  <Mic className="h-3.5 w-3.5" />
                ) : (
                  <MicOff className="h-3.5 w-3.5" />
                )
              }
              onClick={onToggleMic}
            >
              {micEnabled ? "Mute Mic" : "Unmute Mic"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              leftIcon={<PhoneOff className="h-3.5 w-3.5" />}
              onClick={onDisconnect}
            >
              Disconnect Audio
            </Button>
          </>
        )}

        {status === "reconnecting" && (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <RefreshCw className="h-3 w-3 animate-spin" />
            Restoring connection...
          </span>
        )}
      </div>
    </div>
  );
}
