"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mic,
  Video,
  Send,
  PhoneOff,
  Clock,
  Sparkles,
  MessageSquare,
  HelpCircle,
  SkipForward,
  ChevronRight,
  ChevronLeft,
  X,
  Maximize2,
  ShieldAlert,
  Radio,
} from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/Modal";
import { ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/providers/ToastProvider";
import { apiRequest } from "@/lib/api";
import { useWebRTC } from "@/hooks/useWebRTC";

type AiState = "ready" | "listening" | "thinking" | "generating";

const AI_STATE_LABEL: Record<AiState, string> = {
  ready: "Connected",
  listening: "Listening",
  thinking: "Thinking",
  generating: "Speaking",
};

interface LiveQuestion {
  id: string;
  question: string;
  topic: string;
}

interface ChatEntry {
  id: string;
  sender: "ai" | "user";
  text: string;
  time: string;
}

const DEMO_SAMPLE_QUESTIONS: LiveQuestion[] = [
  {
    id: "demo-1",
    topic: "Data Structures",
    question:
      "Explain the difference between a stack and a queue, and give an example use case for each.",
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
    title: "1. AI Interviewer & Candidate Stage",
    description:
      "Google Meet / MS Teams style video stage with continuous camera and microphone monitoring.",
  },
  {
    target: "answer",
    title: "2. Interview Chat Panel",
    description:
      "The AI Interviewer asks each question here. Type your response and submit, or click Skip in demo mode.",
  },
  {
    target: "controls",
    title: "3. Meeting Controls",
    description:
      "Always-on camera & mic status, Chat drawer toggle, Fullscreen toggle, and End Interview.",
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
  const [aiState, setAiState] = useState<AiState>("ready");
  const [answerText, setAnswerText] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [submittedEntries, setSubmittedEntries] = useState<ChatEntry[]>([]);
  const [endDialogOpen, setEndDialogOpen] = useState(false);

  // Fullscreen & screen/tab switch proctoring (2 warnings -> auto-submit on 3rd)
  const [hasEnteredStudio, setHasEnteredStudio] = useState(isDemo);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [warningCount, setWarningCount] = useState(0);
  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const lastViolationAtRef = useRef(0);
  const autoSubmittedRef = useRef(false);

  // Interactive Demo Tour state (only for demo=1)
  const [tourOpen, setTourOpen] = useState(isDemo);
  const [tourStep, setTourStep] = useState(0);
  const [demoFinished, setDemoFinished] = useState(false);

  const {
    attachLocalVideo,
    attachRemoteVideo,
    status: rtcStatus,
    error: rtcError,
    hasRemotePeer,
    audioLevel,
    startCall,
    stopMedia,
  } = useWebRTC(sessionId);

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

  // Automatically start video + mic once session is loaded and studio is entered
  useEffect(() => {
    if (!loadingSession && questions.length > 0 && hasEnteredStudio && rtcStatus === "idle") {
      void startCall();
    }
  }, [loadingSession, questions.length, hasEnteredStudio, rtcStatus, startCall]);

  const handleEndEarly = useCallback(async () => {
    stopMedia();
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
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
  }, [isDemo, router, sessionId, stopMedia]);

  const enterFullscreenAndStart = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      setIsFullscreen(true);
    } catch {
      // Browser blocked or unsupported; studio still proceeds
    }
    setHasEnteredStudio(true);
    setWarningModalOpen(false);
    if (rtcStatus === "idle") {
      await startCall();
    }
  }, [rtcStatus, startCall]);

  // Proctoring: warn twice on fullscreen exit / tab switch, auto-submit on 3rd
  useEffect(() => {
    if (isDemo || !hasEnteredStudio || loadingSession || questions.length === 0) {
      return;
    }

    const recordViolation = () => {
      if (autoSubmittedRef.current) return;
      const now = Date.now();
      if (now - lastViolationAtRef.current < 1500) return;
      lastViolationAtRef.current = now;

      setWarningCount((prev) => {
        const next = prev + 1;
        if (next >= 3) {
          autoSubmittedRef.current = true;
          toast({
            title: "Interview auto-submitted",
            description:
              "Maximum screen/window change warnings exceeded. Submitting your interview.",
            type: "error",
          });
          void handleEndEarly();
        } else {
          setWarningModalOpen(true);
          toast({
            title: `Proctoring Warning ${next} of 2`,
            description:
              "Stay in fullscreen mode and do not switch tabs or minimize the window.",
            type: "warning",
          });
        }
        return next;
      });
    };

    const onFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) {
        recordViolation();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        recordViolation();
      }
    };

    const onWindowBlur = () => {
      recordViolation();
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [handleEndEarly, hasEnteredStudio, isDemo, loadingSession, questions.length, toast]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const handleDemoNextOrSkip = (skipped: boolean) => {
    setAiState("ready");
    if (!skipped && answerText.trim()) {
      setSubmittedEntries((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          sender: "user",
          text: answerText.trim(),
          time: formatTime(secondsElapsed),
        },
      ]);
    }
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setQuestionStartSec(secondsElapsed);
      setAnswerText("");
      if (skipped) {
        toast({ title: "Skipped to next question", type: "info" });
      }
    } else {
      stopMedia();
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
        description: "Enter your answer in the chat box before submitting.",
        type: "warning",
      });
      return;
    }

    const trimmed = answerText.trim();
    setAiState("thinking");
    const answerDuration = Math.max(1, secondsElapsed - questionStartSec);

    try {
      await apiRequest(`/api/interviews/${sessionId}/answer`, {
        method: "POST",
        body: JSON.stringify({
          question_index: currentIdx,
          answer_text: trimmed,
          duration_seconds: answerDuration,
          pause_count: 0,
          longest_pause_seconds: 0,
        }),
      });

      setSubmittedEntries((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          sender: "user",
          text: trimmed,
          time: formatTime(secondsElapsed),
        },
      ]);

      if (currentIdx + 1 < questions.length) {
        setAiState("generating");
        setCurrentIdx((i) => i + 1);
        setQuestionStartSec(secondsElapsed);
        setAnswerText("");
        setAiState("ready");
      } else {
        autoSubmittedRef.current = true;
        stopMedia();
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => {});
        }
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

  if (loadingSession) {
    return (
      <div className="min-h-screen bg-background p-8 max-w-6xl mx-auto space-y-6">
        <Skeleton className="h-14 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="h-96 lg:col-span-8" />
          <Skeleton className="h-96 lg:col-span-4" />
        </div>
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
            Create a free account to unlock AI question generation, measured WPM &amp; filler-word diagnostics, and downloadable PDF reports.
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
                setSubmittedEntries([]);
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

  // Mandatory Fullscreen + Camera/Mic Pre-Join Gate for real interviews
  if (!isDemo && !hasEnteredStudio) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
        <div className="max-w-md w-full rounded-2xl border border-border bg-surface p-8 space-y-5 text-center shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary-text border border-primary/25">
            <Maximize2 className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl font-semibold text-foreground">
              Enter Fullscreen Interview Room
            </h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              This interview requires fullscreen mode with your camera and microphone active throughout the session. Leaving fullscreen or switching tabs gives 2 warnings before auto-submitting.
            </p>
          </div>
          <Button
            size="lg"
            className="w-full"
            leftIcon={<Video className="h-4 w-4" />}
            onClick={() => void enterFullscreenAndStart()}
          >
            Start Fullscreen &amp; Enable Camera/Mic
          </Button>
        </div>
      </div>
    );
  }

  const activeGuide = tourOpen ? DEMO_GUIDE_STEPS[tourStep] : null;
  const currentQuestion = questions[currentIdx];

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-background text-foreground overflow-x-hidden lg:overflow-hidden">
      {/* Top Meet / Teams Header (Single Clean Bar, No Duplicate End Button) */}
      <header className="border-b border-border bg-surface px-4 sm:px-6 h-14 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Logo href={isDemo ? "/" : "/dashboard"} />
          <Badge variant={isDemo ? "demo" : "success"}>
            <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
            {isDemo ? "DEMO" : "LIVE"}
          </Badge>
          <div className="hidden md:flex items-center gap-2 border-l border-border pl-3 text-xs text-muted-foreground truncate">
            <span className="font-medium text-foreground">{category} Interview</span>
            <span>·</span>
            <span>{role}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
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
              Guide
            </Button>
          )}
          {!isDemo && warningCount > 0 && (
            <Badge variant="warning">
              <ShieldAlert className="h-3.5 w-3.5" />
              Warnings: {warningCount}/2
            </Badge>
          )}
          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-2.5 py-1 text-xs font-mono tabular-nums text-foreground">
            <Clock className="h-3.5 w-3.5 text-primary-text" />
            <span>{formatTime(secondsElapsed)}</span>
          </div>
        </div>
      </header>

      {/* Main Meet / Teams Stage + Right Chat Drawer */}
      <main
        id="main-content"
        className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 p-3 sm:p-4"
      >
        {/* Video Call Stage */}
        <div className="flex-1 min-w-0 flex flex-col gap-3 justify-center">
          {/* Interactive Demo Component Guide */}
          {isDemo && activeGuide && (
            <div className="rounded-xl border border-primary/40 bg-primary-soft/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Badge variant="indigo">
                    Guide {tourStep + 1} / {DEMO_GUIDE_STEPS.length}
                  </Badge>
                  <span className="text-xs font-semibold text-foreground">
                    {activeGuide.title}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{activeGuide.description}</p>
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

          {/* Two-Tile Realistic Video Call Grid */}
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 min-h-[260px] items-center rounded-2xl ${
              activeGuide?.target === "video" ? "ring-2 ring-primary/40 p-1" : ""
            }`}
          >
            {/* AI Interviewer Tile */}
            <div className="relative h-full min-h-[240px] max-h-[540px] w-full overflow-hidden rounded-2xl border border-border bg-surface flex flex-col items-center justify-center p-6 shadow-sm">
              <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-surface-muted/95 backdrop-blur-md border border-border px-3 py-1 text-xs font-medium text-foreground">
                <Radio className="h-3.5 w-3.5 text-primary-text" />
                <span>AI Interviewer · {AI_STATE_LABEL[aiState]}</span>
              </div>

              <div
                className={`relative flex h-28 w-28 items-center justify-center rounded-full border-2 transition-all ${
                  aiState === "listening"
                    ? "border-success bg-success/10 text-success"
                    : aiState === "thinking" || aiState === "generating"
                    ? "border-primary bg-primary-soft text-primary-text animate-pulse"
                    : "border-primary/40 bg-primary-soft/60 text-primary-text"
                }`}
              >
                <Sparkles className="h-10 w-10" />
              </div>

              <div className="absolute bottom-3 left-3 rounded-lg bg-surface-muted/95 backdrop-blur-md px-3 py-1 text-xs font-medium text-foreground border border-border">
                AI Interviewer
              </div>
            </div>

            {/* Candidate ("You") Always-On Camera Tile */}
            <div className="relative h-full min-h-[240px] max-h-[540px] w-full overflow-hidden rounded-2xl border border-border bg-surface-muted flex items-center justify-center shadow-sm">
              <video
                ref={attachLocalVideo}
                autoPlay
                muted
                playsInline
                className={`h-full w-full object-cover ${
                  rtcStatus === "ready" || rtcStatus === "peer-connected"
                    ? "block"
                    : "hidden"
                }`}
              />
              {hasRemotePeer && (
                <video
                  ref={attachRemoteVideo}
                  autoPlay
                  playsInline
                  className="absolute bottom-3 right-3 h-20 w-32 rounded-lg border border-border object-cover shadow-lg"
                />
              )}

              <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-surface/90 backdrop-blur-md border border-border px-2.5 py-1 text-[11px] font-medium text-success">
                <Video className="h-3.5 w-3.5" />
                <span>Cam On</span>
              </div>

              {rtcStatus !== "ready" && rtcStatus !== "peer-connected" && (
                <div className="text-center p-5 space-y-3">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface border border-border text-primary-text">
                    <Video className="h-6 w-6" />
                  </div>
                  <p className="text-xs text-muted-foreground max-w-[240px]">
                    {rtcStatus === "error"
                      ? rtcError
                      : "Camera and microphone must remain active during the interview."}
                  </p>
                  <Button
                    size="sm"
                    onClick={() => void startCall()}
                    leftIcon={<Video className="h-3.5 w-3.5" />}
                  >
                    Enable Camera &amp; Mic
                  </Button>
                </div>
              )}

              <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-surface/90 backdrop-blur-md px-3 py-1 text-xs font-medium text-foreground border border-border">
                <Mic className="h-3.5 w-3.5 text-success" />
                <span>You</span>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {audioLevel}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Chat Only */}
        {chatOpen && (
          <aside
            className={`w-full lg:w-[370px] shrink-0 rounded-2xl border border-border bg-surface flex flex-col overflow-hidden shadow-sm ${
              activeGuide?.target === "answer" ? "ring-2 ring-primary/40" : ""
            }`}
          >
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <MessageSquare className="h-4 w-4 text-primary-text" />
                <span>Interview Chat</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-muted-foreground">
                  {currentIdx + 1} / {questions.length}
                </span>
                <button
                  type="button"
                  aria-label="Close chat"
                  onClick={() => setChatOpen(false)}
                  className="rounded-md p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-3 min-h-[220px]">
              <div className="rounded-xl border border-border bg-surface-muted/60 p-3 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="font-semibold text-primary-text">AI Interviewer</span>
                  <span className="font-mono">{formatTime(questionStartSec)}</span>
                </div>
                <p className="text-xs text-foreground leading-relaxed">
                  {currentQuestion?.question}
                </p>
              </div>

              {submittedEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-primary/25 bg-primary-soft/40 p-3 space-y-1 ml-6"
                >
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">You</span>
                    <span className="font-mono">{entry.time}</span>
                  </div>
                  <p className="text-xs text-foreground leading-relaxed">{entry.text}</p>
                </div>
              ))}

              {(aiState === "thinking" || aiState === "generating") && (
                <p className="text-xs text-muted-foreground italic">
                  AI Interviewer is reviewing your message...
                </p>
              )}
            </div>

            <div className="p-3 border-t border-border bg-surface-muted/30 space-y-2.5">
              <textarea
                rows={3}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Type your response..."
                className="w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <div className="flex items-center justify-end gap-2">
                {isDemo && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleDemoNextOrSkip(true)}
                    rightIcon={<SkipForward className="h-3.5 w-3.5" />}
                  >
                    {currentIdx + 1 === questions.length ? "Skip & Finish" : "Skip"}
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSubmitAnswer}
                  loading={aiState === "thinking" || aiState === "generating"}
                  rightIcon={<Send className="h-3.5 w-3.5" />}
                >
                  {currentIdx + 1 === questions.length ? "Submit & Finish" : "Send"}
                </Button>
              </div>
            </div>
          </aside>
        )}
      </main>

      {/* Bottom Google Meet / MS Teams Control Bar (Single End Interview Button) */}
      <footer
        className={`border-t border-border bg-surface px-4 sm:px-6 py-3 shrink-0 ${
          activeGuide?.target === "controls" ? "ring-2 ring-primary/40" : ""
        }`}
      >
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3.5 py-1.5 text-xs font-medium text-success">
              <Mic className="h-3.5 w-3.5" />
              <span>Mic Active</span>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3.5 py-1.5 text-xs font-medium text-success">
              <Video className="h-3.5 w-3.5" />
              <span>Camera Active</span>
            </div>

            {!isDemo && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void enterFullscreenAndStart()}
                leftIcon={<Maximize2 className="h-3.5 w-3.5" />}
              >
                {isFullscreen ? "Fullscreen" : "Enter Fullscreen"}
              </Button>
            )}

            <Button
              type="button"
              variant={chatOpen ? "secondary" : "outline"}
              size="sm"
              onClick={() => setChatOpen((o) => !o)}
              leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
            >
              Chat
            </Button>
          </div>

          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => setEndDialogOpen(true)}
            leftIcon={<PhoneOff className="h-4 w-4" />}
          >
            {isDemo ? "Exit Demo" : "End Interview"}
          </Button>
        </div>
      </footer>

      {/* Proctoring Warning Modal (Warnings 1 & 2) */}
      <ConfirmDialog
        open={warningModalOpen}
        onClose={() => void enterFullscreenAndStart()}
        onConfirm={() => void enterFullscreenAndStart()}
        title={`Warning ${warningCount} of 2: Screen Change Detected`}
        description="You exited fullscreen or switched away from the interview window. Return to fullscreen immediately — after 2 warnings, your interview will be auto-submitted."
        confirmLabel="Return to Fullscreen"
        variant="danger"
      />

      <ConfirmDialog
        open={endDialogOpen}
        onClose={() => setEndDialogOpen(false)}
        onConfirm={() => void handleEndEarly()}
        title={isDemo ? "Exit demo studio?" : "End interview?"}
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
