"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Square,
  Send,
  LogOut,
  Clock,
  Sparkles,
  Keyboard,
  Radio,
  HelpCircle,
  SkipForward,
  ChevronRight,
  ChevronLeft,
  X,
} from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/Modal";
import { ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/providers/ToastProvider";
import { apiRequest } from "@/lib/api";
import { useWebRTC } from "@/hooks/useWebRTC";
import { useLiveKitAudio } from "@/hooks/useLiveKitAudio";
import { LiveKitAudioRoom } from "@/components/interview/LiveKitAudioRoom";

type AiState = "ready" | "listening" | "thinking" | "generating";

const AI_STATE_LABEL: Record<AiState, string> = {
  ready: "Ready for your response",
  listening: "AI is listening...",
  thinking: "AI is analyzing your answer...",
  generating: "Generating next question...",
};

const WAVE_BARS = 16;

interface LiveQuestion {
  id: string;
  question: string;
  topic: string;
}

const DEMO_SAMPLE_QUESTIONS: LiveQuestion[] = [
  {
    id: "demo-1",
    topic: "System Design",
    question:
      "Design an idempotent payment API that safely handles duplicate client retries under high concurrency.",
  },
  {
    id: "demo-2",
    topic: "Distributed Caching",
    question:
      "How would you implement distributed rate limiting across multiple API gateway instances using Redis?",
  },
  {
    id: "demo-3",
    topic: "Databases",
    question:
      "Explain how database connection pooling works and how you mitigate pool exhaustion during traffic spikes.",
  },
];

const DEMO_GUIDE_STEPS = [
  {
    target: "video",
    title: "1. WebRTC Video & Mic Studio",
    description:
      "Streams your local camera via WebRTC and measures live microphone volume (0–100%) using the Web Audio API.",
  },
  {
    target: "question",
    title: "2. Question & Progress Header",
    description:
      "Shows the active topic badge, current question number, completion progress bar, and live session timer.",
  },
  {
    target: "waveform",
    title: "3. Live Audio Waveform & Controls",
    description:
      "Toggle your camera, mute/unmute your microphone, or start/stop recording while watching real-time audio bars.",
  },
  {
    target: "answer",
    title: "4. Response Box, Skip & Submit",
    description:
      "Type your answer directly or use voice, click Skip to move to the next question, or Submit to evaluate and finish.",
  },
] as const;

function LiveInterviewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const isDemo = searchParams.get("demo") === "1";
  const sessionIdParam = searchParams.get("sessionId");
  const [sessionId, setSessionId] = useState<string | null>(
    isDemo ? "demo-preview" : sessionIdParam
  );
  const [category] = useState<string>(searchParams.get("type") || "Technical");
  const [role] = useState<string>(searchParams.get("role") || "Backend Developer");
  const [questions, setQuestions] = useState<LiveQuestion[]>([]);
  const [loadingSession, setLoadingSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [questionStartSec, setQuestionStartSec] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [aiState, setAiState] = useState<AiState>("ready");
  const [answerText, setAnswerText] = useState("");
  const [endDialogOpen, setEndDialogOpen] = useState(false);

  // Interactive Demo Tour state (only for demo=1)
  const [tourOpen, setTourOpen] = useState(isDemo);
  const [tourStep, setTourStep] = useState(0);
  const [demoFinished, setDemoFinished] = useState(false);

  const {
    attachLocalVideo,
    attachRemoteVideo,
    status: rtcStatus,
    error: rtcError,
    cameraEnabled,
    micEnabled,
    hasRemotePeer,
    audioLevel,
    startCall,
    stopMedia,
    toggleCamera,
    toggleMic,
  } = useWebRTC(sessionId);

  const liveKit = useLiveKitAudio(sessionId, isDemo);

  useEffect(() => {
    const init = async () => {
      if (isDemo) {
        setQuestions(DEMO_SAMPLE_QUESTIONS);
        setLoadingSession(false);
        return;
      }

      if (sessionIdParam) {
        const cached = sessionStorage.getItem(`live_session_${sessionIdParam}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          setSessionId(parsed.session_id);
          setQuestions(parsed.questions || []);
          setLoadingSession(false);
          return;
        }
      }

      try {
        const res = await apiRequest<{
          session_id: string;
          questions: LiveQuestion[];
        }>("/api/interviews/start", {
          method: "POST",
          body: JSON.stringify({
            category,
            role,
            experience_level: "Intermediate",
            difficulty: "Medium",
            question_count: Number(searchParams.get("questions") || 3),
            duration_minutes: 30,
            use_resume: false,
          }),
        });
        setSessionId(res.session_id);
        setQuestions(res.questions);
      } catch (err) {
        setSessionError(
          err instanceof Error ? err.message : "Could not initialize live interview session."
        );
      } finally {
        setLoadingSession(false);
      }
    };
    init();
  }, [isDemo, sessionIdParam, category, role, searchParams]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsElapsed((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const toggleRecording = () => {
    if (!micEnabled) {
      toast({
        title: "Microphone muted",
        description: "Unmute your microphone or type your response below.",
        type: "warning",
      });
      return;
    }
    if (isRecording) {
      setIsRecording(false);
      setAiState("ready");
    } else {
      setIsRecording(true);
      setAiState("listening");
    }
  };

  const handleDemoNextOrSkip = (skipped: boolean) => {
    setIsRecording(false);
    setAiState("ready");
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setQuestionStartSec(secondsElapsed);
      setAnswerText("");
      if (skipped) {
        toast({ title: "Skipped to next question", type: "info" });
      }
    } else {
      stopMedia();
      void liveKit.disconnect();
      setDemoFinished(true);
    }
  };

  const handleSubmitAnswer = async () => {
    if (isDemo) {
      if (!answerText.trim()) {
        toast({
          title: "Enter an answer or click Skip",
          description: "In demo mode you can type a short response or skip ahead.",
          type: "info",
        });
        return;
      }
      handleDemoNextOrSkip(false);
      return;
    }

    if (!sessionId) return;
    if (!answerText.trim()) {
      toast({
        title: "Add a response first",
        description: "Enter your answer in the text box before submitting.",
        type: "warning",
      });
      return;
    }

    setIsRecording(false);
    setAiState("thinking");
    const answerDuration = Math.max(1, secondsElapsed - questionStartSec);

    try {
      await apiRequest(`/api/interviews/${sessionId}/answer`, {
        method: "POST",
        body: JSON.stringify({
          question_index: currentIdx,
          answer_text: answerText.trim(),
          duration_seconds: answerDuration,
          pause_count: 0,
          longest_pause_seconds: 0,
        }),
      });

      if (currentIdx + 1 < questions.length) {
        setAiState("generating");
        setCurrentIdx((i) => i + 1);
        setQuestionStartSec(secondsElapsed);
        setAnswerText("");
        setAiState("ready");
      } else {
        stopMedia();
        void liveKit.disconnect();
        await apiRequest(`/api/interviews/${sessionId}/complete`, {
          method: "POST",
        });
        toast({
          title: "Interview completed",
          description: "Your diagnostic report is ready.",
          type: "success",
        });
        router.push(`/dashboard/interviews/results?id=${sessionId}`);
      }
    } catch (err) {
      setAiState("ready");
      toast({
        title: "Submission failed",
        description: err instanceof Error ? err.message : "Could not submit answer.",
        type: "error",
      });
    }
  };

  const handleEndEarly = async () => {
    stopMedia();
    void liveKit.disconnect();
    if (isDemo) {
      router.push("/");
      return;
    }
    if (!sessionId) {
      router.push("/dashboard/interviews");
      return;
    }
    try {
      await apiRequest(`/api/interviews/${sessionId}/complete`, { method: "POST" });
      router.push(`/dashboard/interviews/results?id=${sessionId}`);
    } catch {
      router.push("/dashboard/interviews");
    }
  };

  if (loadingSession) {
    return (
      <div className="min-h-screen bg-background p-8 max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (sessionError || questions.length === 0) {
    return (
      <div className="min-h-screen bg-background p-8 max-w-2xl mx-auto flex items-center justify-center">
        <ErrorState
          title="Unable to start live interview"
          description={sessionError || "Please sign in and try again."}
          onRetry={() => router.push("/dashboard/interviews")}
        />
      </div>
    );
  }

  if (demoFinished) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6 text-center">
        <div className="max-w-md w-full rounded-2xl border border-border bg-surface p-8 space-y-4">
          <Badge variant="success">Demo Walkthrough Complete</Badge>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Ready for real AI scoring?
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Create a free account to unlock Cohere AI question generation, measured WPM &amp; filler-word diagnostics, and downloadable PDF reports.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
            <Link href="/signup">
              <Button className="w-full sm:w-auto">Sign up free</Button>
            </Link>
            <Button
              variant="outline"
              onClick={() => {
                setCurrentIdx(0);
                setAnswerText("");
                setDemoFinished(false);
                setTourOpen(true);
                setTourStep(0);
              }}
            >
              Restart Demo
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const progressPct = Math.round(((currentIdx + 1) / questions.length) * 100);
  const activeGuide = tourOpen ? DEMO_GUIDE_STEPS[tourStep] : null;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-surface px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Logo href={isDemo ? "/" : "/dashboard"} />
          <div className="hidden sm:flex items-center gap-2 border-l border-border pl-4">
            <Badge variant="indigo">{category}</Badge>
            <span className="text-xs font-medium text-muted-foreground">{role}</span>
            {isDemo && <Badge variant="demo">Demo Studio</Badge>}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {isDemo && !tourOpen && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<HelpCircle className="h-3.5 w-3.5" />}
              onClick={() => {
                setTourStep(0);
                setTourOpen(true);
              }}
            >
              Show Guide
            </Button>
          )}
          <Badge
            variant={
              rtcStatus === "peer-connected" || rtcStatus === "ready"
                ? "success"
                : rtcStatus === "error"
                ? "warning"
                : "neutral"
            }
          >
            <Radio className="h-3 w-3" />
            {rtcStatus === "peer-connected"
              ? "WebRTC Peer Live"
              : rtcStatus === "ready"
              ? "WebRTC Camera Live"
              : rtcStatus === "error"
              ? "Audio/Text Mode"
              : "WebRTC Idle"}
          </Badge>
          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-mono tabular-nums">
            <Clock className="h-3.5 w-3.5 text-primary-text" />
            <span>{formatTime(secondsElapsed)}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<LogOut className="h-3.5 w-3.5" />}
            onClick={() => setEndDialogOpen(true)}
          >
            {isDemo ? "Exit Demo" : "End Interview"}
          </Button>
        </div>
      </header>

      <main
        id="main-content"
        className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6"
      >
        {/* Interactive Demo Component Guide (Next / Back / Skip) */}
        {isDemo && activeGuide && (
          <div className="rounded-xl border border-primary/40 bg-primary-soft/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="indigo">
                  Component Guide {tourStep + 1} / {DEMO_GUIDE_STEPS.length}
                </Badge>
                <span className="text-sm font-semibold text-foreground">
                  {activeGuide.title}
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {activeGuide.description}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {tourStep > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setTourStep((s) => s - 1)}
                  leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                  Back
                </Button>
              )}
              {tourStep + 1 < DEMO_GUIDE_STEPS.length ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setTourStep((s) => s + 1)}
                  rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                >
                  Next
                </Button>
              ) : (
                <Button type="button" size="sm" onClick={() => setTourOpen(false)}>
                  Got it
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setTourOpen(false)}
                leftIcon={<X className="h-3.5 w-3.5" />}
              >
                Skip
              </Button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">
              Question {currentIdx + 1} of {questions.length}
            </span>
            <span className="tabular-nums text-muted-foreground">{progressPct}% complete</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* WebRTC Video Call + Question */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div
            className={`lg:col-span-5 rounded-2xl border bg-surface p-4 flex flex-col justify-between gap-3 transition-all ${
              activeGuide?.target === "video" ? "border-primary ring-2 ring-primary/25" : "border-border"
            }`}
          >
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-surface-muted flex items-center justify-center">
              <video
                ref={attachLocalVideo}
                autoPlay
                muted
                playsInline
                className={`h-full w-full object-cover ${
                  rtcStatus === "ready" || rtcStatus === "peer-connected"
                    ? cameraEnabled
                      ? "block"
                      : "hidden"
                    : "hidden"
                }`}
              />
              {hasRemotePeer && (
                <video
                  ref={attachRemoteVideo}
                  autoPlay
                  playsInline
                  className="absolute bottom-2 right-2 h-24 w-36 rounded-lg border border-border object-cover shadow-md"
                />
              )}
              {(rtcStatus === "idle" || rtcStatus === "error" || !cameraEnabled) && (
                <div className="text-center p-4 space-y-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary-text">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-medium text-foreground">
                    {rtcStatus === "error"
                      ? rtcError
                      : !cameraEnabled
                      ? "Camera paused"
                      : "Enable WebRTC Video Call"}
                  </p>
                  {rtcStatus === "idle" && (
                    <Button
                      size="sm"
                      onClick={startCall}
                      leftIcon={<Video className="h-3.5 w-3.5" />}
                    >
                      Start Video &amp; Mic
                    </Button>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${
                    aiState === "listening"
                      ? "bg-success"
                      : aiState === "thinking" || aiState === "generating"
                      ? "bg-warning"
                      : "bg-primary"
                  }`}
                />
                {AI_STATE_LABEL[aiState]}
              </span>
              <span className="font-mono text-[11px]">Mic level: {audioLevel}%</span>
            </div>
          </div>

          <div
            className={`lg:col-span-7 rounded-2xl border bg-surface p-6 flex flex-col justify-between transition-all ${
              activeGuide?.target === "question"
                ? "border-primary ring-2 ring-primary/25"
                : "border-border"
            }`}
          >
            <div>
              <Badge variant="indigo">{questions[currentIdx]?.topic || "Question"}</Badge>
              <h1 className="mt-4 font-display text-lg sm:text-2xl font-semibold tracking-tight leading-snug">
                {questions[currentIdx]?.question}
              </h1>
            </div>

            <div
              className={`mt-6 rounded-xl border bg-surface-muted/50 p-4 transition-all ${
                activeGuide?.target === "waveform"
                  ? "border-primary ring-2 ring-primary/25"
                  : "border-border"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-muted-foreground">
                  {isRecording ? "Recording audio..." : "Audio capture idle"}
                </span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {micEnabled ? "Mic active" : "Mic muted"}
                </span>
              </div>

              <div className="flex items-center justify-center gap-1.5 h-10">
                {Array.from({ length: WAVE_BARS }).map((_, idx) => {
                  const effectiveLevel = Math.max(audioLevel, liveKit.audioLevel);
                  const isAudioLive =
                    rtcStatus === "ready" ||
                    rtcStatus === "peer-connected" ||
                    liveKit.status === "connected";
                  const activeHeight = isAudioLive
                    ? Math.max(20, Math.min(100, effectiveLevel + (idx % 4) * 12))
                    : 65;
                  return (
                    <span
                      key={idx}
                      className={`w-1.5 rounded-full transition-all ${
                        isRecording ? "bg-primary" : "bg-border-strong"
                      }`}
                      style={{
                        height: isRecording ? `${activeHeight}%` : "22%",
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <LiveKitAudioRoom
          room={liveKit.room}
          status={liveKit.status}
          micEnabled={liveKit.micEnabled}
          micPermission={liveKit.micPermission}
          audioLevel={liveKit.audioLevel}
          roomName={liveKit.roomName}
          error={liveKit.error}
          isDemo={isDemo}
          onConnect={() => {
            void liveKit.connect();
          }}
          onToggleMic={() => {
            void liveKit.toggleMic();
          }}
          onDisconnect={() => {
            void liveKit.disconnect();
          }}
        />

        <div
          className={`rounded-2xl border bg-surface p-5 sm:p-6 space-y-4 transition-all ${
            activeGuide?.target === "answer" ? "border-primary ring-2 ring-primary/25" : "border-border"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleCamera}
                leftIcon={
                  cameraEnabled ? (
                    <Video className="h-4 w-4 text-primary-text" />
                  ) : (
                    <VideoOff className="h-4 w-4 text-error" />
                  )
                }
              >
                {cameraEnabled ? "Cam On" : "Cam Off"}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  toggleMic();
                  if (isRecording) {
                    setIsRecording(false);
                    setAiState("ready");
                  }
                }}
                leftIcon={
                  micEnabled ? (
                    <Mic className="h-4 w-4 text-primary-text" />
                  ) : (
                    <MicOff className="h-4 w-4 text-error" />
                  )
                }
              >
                {micEnabled ? "Mic On" : "Mic Muted"}
              </Button>

              <Button
                type="button"
                variant={isRecording ? "danger" : "secondary"}
                size="sm"
                onClick={toggleRecording}
                leftIcon={isRecording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              >
                {isRecording ? "Stop Recording" : "Start Recording"}
              </Button>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Keyboard className="h-3.5 w-3.5" />
              {isDemo ? "Type or skip in demo mode" : "Type your answer below for Cohere AI evaluation"}
            </span>
          </div>

          <textarea
            rows={4}
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            placeholder="Write your structured answer here..."
            className="w-full rounded-xl border border-border bg-background p-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />

          <div className="flex items-center justify-end gap-2.5">
            {isDemo && (
              <Button
                type="button"
                variant="outline"
                onClick={() => handleDemoNextOrSkip(true)}
                rightIcon={<SkipForward className="h-3.5 w-3.5" />}
              >
                {currentIdx + 1 === questions.length ? "Skip & Finish" : "Skip Question"}
              </Button>
            )}
            <Button
              type="button"
              onClick={handleSubmitAnswer}
              loading={aiState === "thinking" || aiState === "generating"}
              rightIcon={<Send className="h-3.5 w-3.5" />}
            >
              {currentIdx + 1 === questions.length ? "Submit & Finish" : "Submit Answer"}
            </Button>
          </div>
        </div>
      </main>

      <ConfirmDialog
        open={endDialogOpen}
        onClose={() => setEndDialogOpen(false)}
        onConfirm={handleEndEarly}
        title={isDemo ? "Exit demo studio?" : "End interview early?"}
        description={
          isDemo
            ? "You will return to the home page."
            : "Your submitted answers will be scored and saved."
        }
        confirmLabel={isDemo ? "Exit Demo" : "End & View Results"}
        variant="danger"
      />
    </div>
  );
}

export default function LiveInterviewPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LiveInterviewContent />
    </Suspense>
  );
}
