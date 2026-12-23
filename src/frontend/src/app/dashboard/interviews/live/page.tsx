"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mic,
  MicOff,
  Square,
  Send,
  LogOut,
  Clock,
  Sparkles,
  Keyboard,
} from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/Modal";
import { ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/providers/ToastProvider";
import { apiRequest } from "@/lib/api";

type AiState = "ready" | "listening" | "thinking" | "generating";

const AI_STATE_LABEL: Record<AiState, string> = {
  ready: "Ready for your response",
  listening: "AI is listening...",
  thinking: "AI is analyzing your answer...",
  generating: "Generating next question...",
};

const WAVE_HEIGHTS = [35, 65, 90, 50, 80, 45, 95, 60, 75, 40, 85, 55, 70, 45, 88, 52];

interface LiveQuestion {
  id: string;
  question: string;
  topic: string;
}

function LiveInterviewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const sessionIdParam = searchParams.get("sessionId");
  const [sessionId, setSessionId] = useState<string | null>(sessionIdParam);
  const [category, setCategory] = useState<string>(searchParams.get("type") || "Technical");
  const [role, setRole] = useState<string>(searchParams.get("role") || "Software Engineer");
  const [questions, setQuestions] = useState<LiveQuestion[]>([]);
  const [loadingSession, setLoadingSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [questionStartSec, setQuestionStartSec] = useState(0);
  const [micEnabled, setMicEnabled] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [aiState, setAiState] = useState<AiState>("ready");
  const [answerText, setAnswerText] = useState("");
  const [endDialogOpen, setEndDialogOpen] = useState(false);

  useEffect(() => {
    const init = async () => {
      if (sessionIdParam) {
        const cached = sessionStorage.getItem(`live_session_${sessionIdParam}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          setSessionId(parsed.session_id);
          setCategory(parsed.category || category);
          setRole(parsed.role || role);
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
  }, [sessionIdParam]);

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

  const handleSubmitAnswer = async () => {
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
        await apiRequest(`/api/interviews/${sessionId}/complete`, {
          method: "POST",
        });
        toast({
          title: "Interview completed",
          description: "Your diagnostic report is ready.",
          type: "success",
        });
        router.push(`/dashboard/interviews/results/${sessionId}`);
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
    if (!sessionId) {
      router.push("/dashboard/interviews");
      return;
    }
    try {
      await apiRequest(`/api/interviews/${sessionId}/complete`, { method: "POST" });
      router.push(`/dashboard/interviews/results/${sessionId}`);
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
          description={sessionError || "Sign in and ensure the FastAPI backend + Cohere API key are configured."}
          onRetry={() => router.push("/dashboard/interviews")}
        />
      </div>
    );
  }

  const progressPct = Math.round(((currentIdx + 1) / questions.length) * 100);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-surface px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Logo href="/dashboard" />
          <div className="hidden sm:flex items-center gap-2 border-l border-border pl-4">
            <Badge variant="indigo">{category}</Badge>
            <span className="text-xs font-medium text-muted-foreground">{role}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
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
            End Interview
          </Button>
        </div>
      </header>

      <main id="main-content" className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-10 flex flex-col gap-6">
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-2xl border border-border bg-surface p-6 flex flex-col items-center justify-center text-center">
            <div className="relative flex items-center justify-center h-28 w-28">
              {(aiState === "listening" || aiState === "thinking" || aiState === "generating") && (
                <span className="absolute inset-0 rounded-full border-2 border-primary/40 animate-pulse-ring" />
              )}
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary-soft border border-primary/30 text-primary-text">
                <Sparkles className="h-8 w-8" />
              </div>
            </div>

            <p className="mt-3 text-sm font-semibold">InterviewAI Lead</p>
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs text-muted-foreground">
              <span
                className={`h-2 w-2 rounded-full ${
                  aiState === "listening"
                    ? "bg-success"
                    : aiState === "thinking" || aiState === "generating"
                    ? "bg-warning"
                    : "bg-primary"
                }`}
              />
              <span>{AI_STATE_LABEL[aiState]}</span>
            </div>
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-border bg-surface p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <Badge variant="indigo">{questions[currentIdx]?.topic || "Question"}</Badge>
              <h1 className="mt-4 font-display text-lg sm:text-2xl font-semibold tracking-tight leading-snug">
                {questions[currentIdx]?.question}
              </h1>
            </div>

            <div className="mt-8 rounded-xl border border-border bg-surface-muted/50 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-muted-foreground">
                  {isRecording ? "Recording audio..." : "Audio capture idle"}
                </span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {micEnabled ? "Mic active" : "Mic muted"}
                </span>
              </div>

              <div className="flex items-center justify-center gap-1.5 h-10">
                {WAVE_HEIGHTS.map((h, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-full transition-all ${
                      isRecording ? "bg-primary animate-wave-bar" : "bg-border-strong"
                    }`}
                    style={{
                      height: isRecording ? `${h}%` : "22%",
                      animationDelay: `${idx * 60}ms`,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setMicEnabled((m) => !m);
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
              Type your answer below for Cohere AI evaluation
            </span>
          </div>

          <textarea
            rows={4}
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            placeholder="Write your structured answer here..."
            className="w-full rounded-xl border border-border bg-background p-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />

          <div className="flex items-center justify-end gap-3">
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
        title="End interview early?"
        description="Your submitted answers will be scored and saved."
        confirmLabel="End & View Results"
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
