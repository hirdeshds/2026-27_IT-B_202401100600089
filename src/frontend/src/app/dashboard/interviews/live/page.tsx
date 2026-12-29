"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Send,
  PhoneOff,
  Clock,
  Sparkles,
  MessageSquare,
  FileText,
  HelpCircle,
  SkipForward,
  ChevronRight,
  ChevronLeft,
  X,
  Radio,
  Volume2,
  AlertCircle,
  Maximize2,
} from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/Modal";
import { ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/providers/ToastProvider";
import { apiRequest } from "@/lib/api";
import { useWebRTC } from "@/hooks/useWebRTC";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";

type AiState =
  | "INITIALIZING"
  | "AI_SPEAKING"
  | "LISTENING"
  | "TRANSCRIBING"
  | "PROCESSING_ANSWER"
  | "GENERATING_FOLLOWUP"
  | "INTERVIEW_COMPLETED"
  | "ERROR";

type SideTab = "chat" | "transcript";

const AI_STATE_LABEL: Record<AiState, string> = {
  INITIALIZING: "Initializing",
  AI_SPEAKING: "Speaking",
  LISTENING: "Listening",
  TRANSCRIBING: "Transcribing",
  PROCESSING_ANSWER: "Processing Answer",
  GENERATING_FOLLOWUP: "Generating Follow-up",
  INTERVIEW_COMPLETED: "Completed",
  ERROR: "Error",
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
      "Teams-inspired video call stage with animated AI avatar states and your live WebRTC camera preview.",
  },
  {
    target: "question",
    title: "2. Current Question Panel",
    description:
      "Shows the active topic, question progress, and spoken question delivery.",
  },
  {
    target: "answer",
    title: "3. Chat & Live Transcript Panel",
    description:
      "View live speech-to-text transcripts (interim + finalized) or type manually in Chat.",
  },
  {
    target: "controls",
    title: "4. Meeting Controls",
    description:
      "Toggle Mic, Camera, Repeat Question, Transcript/Chat tabs, or End Interview.",
  },
] as const;

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60).toString().padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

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

  const [hasEnteredStudio, setHasEnteredStudio] = useState(isDemo);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [questionStartSec, setQuestionStartSec] = useState(0);
  const [aiState, setAiState] = useState<AiState>("INITIALIZING");
  const [panelOpen, setPanelOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<SideTab>("transcript");
  const [submittedEntries, setSubmittedEntries] = useState<ChatEntry[]>([]);
  const [endDialogOpen, setEndDialogOpen] = useState(false);

  const lastSpokenKeyRef = useRef<string | null>(null);
  const secondsElapsedRef = useRef(0);
  const submittingRef = useRef(false);
  const submitAnswerRef = useRef<() => void>(() => {});
  const allowNavigationRef = useRef(false);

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

  const {
    supported: speechSupported,
    isListening,
    finalTranscript,
    interimTranscript,
    error: speechError,
    start: startRecognition,
    stop: stopRecognition,
    resetTranscript,
    setTranscriptManually,
    getCombinedTranscript,
  } = useSpeechRecognition({
    silenceThresholdMs: 3200,
    onSilenceTimeout: () => {
      if (!isDemo && !submittingRef.current) {
        submitAnswerRef.current();
      }
    },
  });

  const { speak, cancel: cancelSpeech } = useSpeechSynthesis();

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
      setSecondsElapsed((s) => {
        const next = s + 1;
        secondsElapsedRef.current = next;
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const enterFullscreenAndStart = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      setIsFullscreen(Boolean(document.fullscreenElement));
    } catch {
      // Proceed even if browser blocks fullscreen
    }
    setHasEnteredStudio(true);
    if (rtcStatus === "idle") {
      await startCall();
    }
  }, [rtcStatus, startCall]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Prevent browser Back button / accidental exit once the interview starts
  useEffect(() => {
    if (isDemo || !hasEnteredStudio || loadingSession || questions.length === 0) {
      return;
    }

    window.history.pushState(null, "", window.location.href);
    const onPopState = () => {
      if (allowNavigationRef.current) return;
      window.history.pushState(null, "", window.location.href);
      toast({
        title: "Interview in progress",
        description: "Finish or click End Interview to leave this session.",
        type: "warning",
      });
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (allowNavigationRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [hasEnteredStudio, isDemo, loadingSession, questions.length, toast]);

  // Automatically start WebRTC camera + mic once entered
  useEffect(() => {
    if (!loadingSession && questions.length > 0 && hasEnteredStudio && rtcStatus === "idle") {
      void startCall();
    }
  }, [hasEnteredStudio, loadingSession, questions.length, rtcStatus, startCall]);

  const askQuestionAloud = useCallback(
    (text: string) => {
      stopRecognition();
      setAiState("AI_SPEAKING");
      let completed = false;
      const startListeningPhase = () => {
        if (completed) return;
        completed = true;
        if (!isDemo && micEnabled && speechSupported) {
          setAiState("LISTENING");
          startRecognition();
        } else {
          setAiState("LISTENING");
        }
      };

      // Safety fallback in case browser speechSynthesis stalls without firing onend
      const fallbackTimer = setTimeout(startListeningPhase, Math.max(2500, text.length * 85));

      speak(text, {
        onStart: () => setAiState("AI_SPEAKING"),
        onEnd: () => {
          clearTimeout(fallbackTimer);
          startListeningPhase();
        },
      });
    },
    [isDemo, micEnabled, speak, speechSupported, startRecognition, stopRecognition]
  );

  // Automatically speak each new question aloud and record it in chat
  useEffect(() => {
    const q = questions[currentIdx];
    if (loadingSession || !hasEnteredStudio || !q?.question) return;
    const key = `${q.id}:${q.question}`;
    if (lastSpokenKeyRef.current === key) return;
    lastSpokenKeyRef.current = key;

    const timer = setTimeout(() => {
      setSubmittedEntries((prev) => {
        if (prev.some((e) => e.id === `ai-${q.id}`)) return prev;
        return [
          ...prev,
          {
            id: `ai-${q.id}`,
            sender: "ai",
            text: q.question,
            time: formatTime(secondsElapsedRef.current),
          },
        ];
      });
      askQuestionAloud(q.question);
    }, 60);

    return () => clearTimeout(timer);
  }, [askQuestionAloud, currentIdx, hasEnteredStudio, loadingSession, questions]);

  const shutdownAllDevices = useCallback(() => {
    allowNavigationRef.current = true;
    cancelSpeech();
    stopRecognition();
    stopMedia();
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    setAiState("INTERVIEW_COMPLETED");
  }, [cancelSpeech, stopMedia, stopRecognition]);

  useEffect(() => {
    return () => {
      cancelSpeech();
      stopRecognition();
      stopMedia();
    };
  }, [cancelSpeech, stopMedia, stopRecognition]);

  const handleToggleMic = () => {
    const nextMicEnabled = !micEnabled;
    toggleMic();
    if (!nextMicEnabled) {
      stopRecognition();
      if (aiState === "LISTENING" || aiState === "TRANSCRIBING") {
        setAiState("INITIALIZING");
      }
    } else if (
      !isDemo &&
      speechSupported &&
      aiState !== "AI_SPEAKING" &&
      aiState !== "PROCESSING_ANSWER" &&
      aiState !== "GENERATING_FOLLOWUP"
    ) {
      setAiState("LISTENING");
      startRecognition();
    }
  };

  const handleEndEarly = useCallback(async () => {
    shutdownAllDevices();
    if (isDemo) {
      router.push("/");
      return;
    }
    if (!sessionId) {
      router.push("/dashboard/interviews");
      return;
    }
    const hasSubmittedAnswer = submittedEntries.some((e) => e.sender === "user");
    try {
      if (!hasSubmittedAnswer) {
        await apiRequest(`/api/interviews/${sessionId}/cancel`, { method: "POST" });
        router.push("/dashboard/interviews");
        return;
      }
      await apiRequest(`/api/interviews/${sessionId}/complete`, { method: "POST" });
      router.push(`/dashboard/interviews/results?id=${sessionId}`);
    } catch {
      router.push("/dashboard/interviews");
    }
  }, [isDemo, router, sessionId, shutdownAllDevices, submittedEntries]);

  const handleDemoNextOrSkip = (skipped: boolean) => {
    cancelSpeech();
    stopRecognition();
    setAiState("INITIALIZING");
    const trimmed = getCombinedTranscript();
    if (!skipped && trimmed) {
      setSubmittedEntries((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          sender: "user",
          text: trimmed,
          time: formatTime(secondsElapsed),
        },
      ]);
    }
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setQuestionStartSec(secondsElapsed);
      resetTranscript();
      if (skipped) {
        toast({ title: "Skipped to next question", type: "info" });
      }
    } else {
      shutdownAllDevices();
      setDemoFinished(true);
    }
  };

  const handleSubmitAnswer = async () => {
    if (isDemo) {
      if (!getCombinedTranscript()) {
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

    if (!sessionId || submittingRef.current) return;
    const trimmed = getCombinedTranscript();
    if (!trimmed) {
      toast({
        title: "Add a response first",
        description: "Speak your answer or type it in the input box before sending.",
        type: "warning",
      });
      return;
    }

    submittingRef.current = true;
    cancelSpeech();
    stopRecognition();
    setAiState("PROCESSING_ANSWER");
    const answerDuration = Math.max(1, secondsElapsed - questionStartSec);

    try {
      setAiState("GENERATING_FOLLOWUP");
      const res = await apiRequest<{
        next_question?: LiveQuestion;
      }>(`/api/interviews/${sessionId}/answer`, {
        method: "POST",
        body: JSON.stringify({
          question_index: currentIdx,
          answer_text: trimmed,
          duration_seconds: answerDuration,
          pause_count: 0,
          longest_pause_seconds: 0,
          idempotency_key: `${sessionId}-q${currentIdx}`,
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
        if (res?.next_question?.question) {
          setQuestions((prev) =>
            prev.map((q, idx) =>
              idx === currentIdx + 1 ? res.next_question! : q
            )
          );
        }
        resetTranscript();
        setQuestionStartSec(secondsElapsed);
        setCurrentIdx((i) => i + 1);
      } else {
        shutdownAllDevices();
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
      setAiState("ERROR");
      toast({
        title: "Submission failed",
        description: err instanceof Error ? err.message : "Could not submit answer.",
        type: "error",
      });
    } finally {
      submittingRef.current = false;
    }
  };

  useEffect(() => {
    submitAnswerRef.current = () => {
      void handleSubmitAnswer();
    };
  });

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
                lastSpokenKeyRef.current = null;
                setCurrentIdx(0);
                resetTranscript();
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

  // Fullscreen & Audio/Video Pre-Join Gate for live interviews
  if (!isDemo && !hasEnteredStudio) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
        <div className="max-w-md w-full rounded-2xl border border-border bg-surface p-8 space-y-5 text-center shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary-text border border-primary/25">
            <Maximize2 className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl font-semibold text-foreground">
              Enter Fullscreen Interview
            </h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Your interview will open in fullscreen mode with your camera, microphone, AI voice, and live speech recognition enabled. Once started, use End Interview to exit.
            </p>
          </div>
          <Button
            size="lg"
            className="w-full"
            leftIcon={<Video className="h-4 w-4" />}
            onClick={() => void enterFullscreenAndStart()}
          >
            Start Fullscreen Interview
          </Button>
        </div>
      </div>
    );
  }

  const progressPct = Math.round(((currentIdx + 1) / questions.length) * 100);
  const activeGuide = tourOpen ? DEMO_GUIDE_STEPS[tourStep] : null;
  const currentQuestion = questions[currentIdx];
  const displayAiState: AiState =
    interimTranscript && aiState === "LISTENING" ? "TRANSCRIBING" : aiState;
  const liveComposerValue = interimTranscript
    ? finalTranscript
      ? `${finalTranscript} ${interimTranscript}`
      : interimTranscript
    : finalTranscript;

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-background text-foreground overflow-x-hidden lg:overflow-hidden">
      {/* Top Header (Theme-Aware, Back Navigation Disabled During Live Session) */}
      <header className="border-b border-border bg-surface px-4 sm:px-6 h-14 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {isDemo ? (
            <Logo href="/" />
          ) : (
            <div className="pointer-events-none select-none">
              <Logo href="#" />
            </div>
          )}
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
          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-2.5 py-1 text-xs font-mono tabular-nums text-foreground">
            <Clock className="h-3.5 w-3.5 text-primary-text" />
            <span>{formatTime(secondsElapsed)}</span>
          </div>
        </div>
      </header>

      {/* Main Stage + Right Chat/Transcript Panel */}
      <main
        id="main-content"
        className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 p-3 sm:p-4"
      >
        <div className="flex-1 min-w-0 flex flex-col gap-3">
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

          {/* Split Video Stage */}
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 min-h-[240px] rounded-2xl ${
              activeGuide?.target === "video" ? "ring-2 ring-primary/40 p-1" : ""
            }`}
          >
            {/* Large AI Interviewer Avatar Tile */}
            <div className="relative h-full min-h-[230px] w-full overflow-hidden rounded-2xl border border-border bg-surface flex flex-col items-center justify-center p-6 shadow-sm">
              <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-surface-muted/95 backdrop-blur-md border border-border px-3 py-1 text-xs font-medium text-foreground">
                <Radio className="h-3.5 w-3.5 text-primary-text" />
                <span>AI Interviewer · {AI_STATE_LABEL[displayAiState]}</span>
              </div>

              <div
                className={`relative flex h-28 w-28 items-center justify-center rounded-full border-2 transition-all ${
                  displayAiState === "AI_SPEAKING"
                    ? "border-primary bg-primary-soft text-primary-text scale-105"
                    : displayAiState === "LISTENING" || displayAiState === "TRANSCRIBING"
                    ? "border-success bg-success/10 text-success"
                    : displayAiState === "PROCESSING_ANSWER" || displayAiState === "GENERATING_FOLLOWUP"
                    ? "border-warning bg-warning/10 text-warning animate-pulse"
                    : "border-border bg-surface-muted text-muted-foreground"
                }`}
              >
                <Sparkles className="h-11 w-11" />
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                {displayAiState === "AI_SPEAKING"
                  ? "Speaking question..."
                  : displayAiState === "TRANSCRIBING"
                  ? "Transcribing your response..."
                  : displayAiState === "LISTENING"
                  ? "Listening to your answer..."
                  : displayAiState === "PROCESSING_ANSWER" || displayAiState === "GENERATING_FOLLOWUP"
                  ? "Evaluating & preparing follow-up..."
                  : "Ready"}
              </p>

              <div className="absolute bottom-3 left-3 rounded-lg bg-surface-muted/95 backdrop-blur-md px-3 py-1 text-xs font-medium text-foreground border border-border">
                AI Interviewer
              </div>
            </div>

            {/* Candidate WebRTC Camera Tile */}
            <div className="relative h-full min-h-[230px] w-full overflow-hidden rounded-2xl border border-border bg-surface-muted flex items-center justify-center shadow-sm">
              <video
                ref={attachLocalVideo}
                autoPlay
                muted
                playsInline
                className={`h-full w-full object-cover ${
                  (rtcStatus === "ready" || rtcStatus === "peer-connected") && cameraEnabled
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

              <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-surface/90 backdrop-blur-md border border-border px-2.5 py-1 text-[11px] font-medium text-foreground">
                {cameraEnabled && (rtcStatus === "ready" || rtcStatus === "peer-connected") ? (
                  <>
                    <Video className="h-3.5 w-3.5 text-success" />
                    <span>Cam On</span>
                  </>
                ) : (
                  <>
                    <VideoOff className="h-3.5 w-3.5 text-warning" />
                    <span>Cam Off</span>
                  </>
                )}
              </div>

              {(rtcStatus === "idle" || rtcStatus === "error" || !cameraEnabled) && (
                <div className="text-center p-5 space-y-3">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface border border-border text-primary-text">
                    <Video className="h-6 w-6" />
                  </div>
                  <p className="text-xs text-muted-foreground max-w-[240px]">
                    {rtcStatus === "error"
                      ? rtcError
                      : !cameraEnabled
                      ? "Camera paused"
                      : "Enable camera & microphone"}
                  </p>
                  {rtcStatus === "idle" && (
                    <Button
                      size="sm"
                      onClick={() => void startCall()}
                      leftIcon={<Video className="h-3.5 w-3.5" />}
                    >
                      Enable Camera &amp; Mic
                    </Button>
                  )}
                </div>
              )}

              <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-surface/90 backdrop-blur-md px-3 py-1 text-xs font-medium text-foreground border border-border">
                {micEnabled ? (
                  <Mic className="h-3.5 w-3.5 text-success" />
                ) : (
                  <MicOff className="h-3.5 w-3.5 text-error" />
                )}
                <span>You</span>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {audioLevel}%
                </span>
              </div>
            </div>
          </div>

          {/* Current Question Panel */}
          <div
            className={`rounded-2xl border border-border bg-surface p-4 space-y-2.5 shrink-0 ${
              activeGuide?.target === "question" ? "ring-2 ring-primary/40" : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="indigo">{currentQuestion?.topic || "Question"}</Badge>
                <span className="text-xs text-muted-foreground">Current Question</span>
              </div>
              <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium tabular-nums text-foreground">
                {currentIdx + 1} of {questions.length}
              </span>
            </div>
            <h1 className="font-display text-sm sm:text-lg font-semibold leading-snug text-foreground">
              {currentQuestion?.question}
            </h1>
            <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right Panel: Chat & Live Transcript */}
        {panelOpen && (
          <aside
            className={`w-full lg:w-[380px] shrink-0 rounded-2xl border border-border bg-surface flex flex-col overflow-hidden shadow-sm ${
              activeGuide?.target === "answer" ? "ring-2 ring-primary/40" : ""
            }`}
          >
            <div className="grid grid-cols-2 border-b border-border bg-surface-muted/40">
              <button
                type="button"
                onClick={() => setActiveTab("transcript")}
                className={`flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-colors ${
                  activeTab === "transcript"
                    ? "border-primary text-primary-text bg-surface"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Transcript</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-colors ${
                  activeTab === "chat"
                    ? "border-primary text-primary-text bg-surface"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Chat</span>
              </button>
            </div>

            {activeTab === "chat" ? (
              <div className="flex-1 p-4 overflow-y-auto space-y-3 min-h-[200px]">
                {submittedEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className={
                      entry.sender === "ai"
                        ? "rounded-xl border border-border bg-surface-muted/60 p-3 space-y-1"
                        : "rounded-xl border border-primary/25 bg-primary-soft/40 p-3 space-y-1 ml-6"
                    }
                  >
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span
                        className={`font-semibold ${
                          entry.sender === "ai" ? "text-primary-text" : "text-foreground"
                        }`}
                      >
                        {entry.sender === "ai" ? "AI Interviewer" : "You"}
                      </span>
                      <span className="font-mono">{entry.time}</span>
                    </div>
                    <p className="text-xs text-foreground leading-relaxed">{entry.text}</p>
                  </div>
                ))}

                {(aiState === "PROCESSING_ANSWER" || aiState === "GENERATING_FOLLOWUP") && (
                  <p className="text-xs text-muted-foreground italic">
                    AI Interviewer is evaluating your answer and generating the next question...
                  </p>
                )}
              </div>
            ) : (
              <div className="flex-1 p-4 overflow-y-auto space-y-3 min-h-[200px]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    {isListening ? "SpeechRecognition Active" : "SpeechRecognition Standby"}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    Mic: {audioLevel}%
                  </span>
                </div>

                {speechError && (
                  <div className="flex items-start justify-between gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-[11px] text-foreground">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-warning mt-0.5" />
                      <span>{speechError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        stopRecognition();
                        startRecognition();
                      }}
                      className="shrink-0 rounded border border-warning/40 px-2 py-0.5 text-[10px] font-semibold hover:bg-warning/20"
                    >
                      Retry Mic
                    </button>
                  </div>
                )}

                <div className="rounded-xl border border-border bg-surface-muted/50 p-3 space-y-2 min-h-[120px]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Live Transcript
                  </p>
                  <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">
                    {finalTranscript || (interimTranscript ? "" : "Speak into your microphone — your words appear here live.")}
                  </p>
                  {interimTranscript && (
                    <p className="text-xs text-primary-text italic leading-relaxed">
                      {interimTranscript}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Manual Answer Input Fallback + I'm Done */}
            <div className="p-3 border-t border-border bg-surface-muted/30 space-y-2.5">
              <textarea
                rows={3}
                value={liveComposerValue}
                onChange={(e) => setTranscriptManually(e.target.value)}
                placeholder={
                  speechSupported
                    ? "Speak into your mic or edit/type your answer..."
                    : "Type your answer here..."
                }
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
                  loading={aiState === "PROCESSING_ANSWER" || aiState === "GENERATING_FOLLOWUP"}
                  rightIcon={<Send className="h-3.5 w-3.5" />}
                >
                  {currentIdx + 1 === questions.length ? "Submit & Finish" : "I'm Done"}
                </Button>
              </div>
            </div>
          </aside>
        )}
      </main>

      {/* Bottom Control Bar */}
      <footer
        className={`border-t border-border bg-surface px-4 sm:px-6 py-3 shrink-0 ${
          activeGuide?.target === "controls" ? "ring-2 ring-primary/40" : ""
        }`}
      >
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToggleMic}
              leftIcon={
                micEnabled ? (
                  <Mic className="h-4 w-4 text-success" />
                ) : (
                  <MicOff className="h-4 w-4 text-error" />
                )
              }
            >
              {micEnabled ? "Mic On" : "Muted"}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={rtcStatus === "idle" ? () => void startCall() : toggleCamera}
              leftIcon={
                cameraEnabled && (rtcStatus === "ready" || rtcStatus === "peer-connected") ? (
                  <Video className="h-4 w-4 text-success" />
                ) : (
                  <VideoOff className="h-4 w-4 text-warning" />
                )
              }
            >
              {rtcStatus === "idle" ? "Start Video" : cameraEnabled ? "Camera On" : "Camera Off"}
            </Button>

            {currentQuestion?.question && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => askQuestionAloud(currentQuestion.question)}
                leftIcon={<Volume2 className="h-3.5 w-3.5" />}
              >
                Repeat Question
              </Button>
            )}

            {!isDemo && !isFullscreen && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void enterFullscreenAndStart()}
                leftIcon={<Maximize2 className="h-3.5 w-3.5" />}
              >
                Fullscreen
              </Button>
            )}

            <Button
              type="button"
              variant={panelOpen && activeTab === "transcript" ? "secondary" : "outline"}
              size="sm"
              onClick={() => {
                setPanelOpen(true);
                setActiveTab("transcript");
              }}
              leftIcon={<FileText className="h-3.5 w-3.5" />}
            >
              Transcript
            </Button>

            <Button
              type="button"
              variant={panelOpen && activeTab === "chat" ? "secondary" : "outline"}
              size="sm"
              onClick={() => {
                if (panelOpen && activeTab === "chat") {
                  setPanelOpen(false);
                } else {
                  setPanelOpen(true);
                  setActiveTab("chat");
                }
              }}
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
