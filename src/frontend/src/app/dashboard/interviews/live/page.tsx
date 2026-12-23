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
import { useToast } from "@/components/providers/ToastProvider";
import { LIVE_QUESTION_BANK, type InterviewCategory } from "@/lib/demo-data";

type AiState = "ready" | "listening" | "thinking" | "generating";

const AI_STATE_LABEL: Record<AiState, string> = {
  ready: "Ready for your response",
  listening: "AI is listening...",
  thinking: "AI is analyzing your answer...",
  generating: "Generating next question...",
};

const WAVE_HEIGHTS = [35, 65, 90, 50, 80, 45, 95, 60, 75, 40, 85, 55, 70, 45, 88, 52];

function LiveInterviewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const category = (searchParams.get("type") as InterviewCategory) || "Technical";
  const role = searchParams.get("role") || "Software Engineer";
  const totalQuestions = Math.min(
    5,
    Math.max(2, Number(searchParams.get("questions") || 5))
  );

  const questions = (LIVE_QUESTION_BANK[category] || LIVE_QUESTION_BANK.Technical).slice(
    0,
    totalQuestions
  );

  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [micEnabled, setMicEnabled] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [aiState, setAiState] = useState<AiState>("ready");
  const [answerText, setAnswerText] = useState("");
  const [endDialogOpen, setEndDialogOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsElapsed((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, "0");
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
      if (!answerText.trim()) {
        setAnswerText(
          "Captured voice transcript (demo): I would start by clarifying throughput and latency constraints, then design a stateless API tier backed by PostgreSQL with idempotency keys and Redis caching."
        );
      }
    } else {
      setIsRecording(true);
      setAiState("listening");
    }
  };

  const handleSubmitAnswer = () => {
    if (!answerText.trim() && !isRecording) {
      toast({
        title: "Add a response first",
        description: "Record an audio answer or type your response.",
        type: "warning",
      });
      return;
    }

    setIsRecording(false);
    setAiState("thinking");

    setTimeout(() => {
      if (currentIdx + 1 < questions.length) {
        setAiState("generating");
        setTimeout(() => {
          setCurrentIdx((i) => i + 1);
          setAnswerText("");
          setAiState("ready");
        }, 650);
      } else {
        toast({
          title: "Interview completed",
          description: "Generating your detailed AI diagnostic report...",
          type: "success",
        });
        router.push("/dashboard/interviews/results/int-101");
      }
    }, 800);
  };

  const progressPct = Math.round(((currentIdx + 1) / questions.length) * 100);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B0F19] text-[#172033] dark:text-[#F8FAFC]">
      {/* Distraction-free Top Bar */}
      <header className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Logo href="/dashboard" />
          <div className="hidden sm:flex items-center gap-2 border-l border-[#E2E8F0] dark:border-[#1E293B] pl-4">
            <Badge variant="indigo">{category}</Badge>
            <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              {role}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] px-3 py-1.5 text-xs font-mono tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[#5546E8]" />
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

      {/* Main Studio */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-10 flex flex-col gap-6">
        {/* Progress Indicator */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#172033] dark:text-[#F8FAFC]">
              Question {currentIdx + 1} of {questions.length}
            </span>
            <span className="tabular-nums text-[#64748B] dark:text-[#94A3B8]">
              {progressPct}% complete
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#5546E8] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* AI Interviewer + Question Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* AI Interviewer Avatar Panel */}
          <div className="lg:col-span-4 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 flex flex-col items-center justify-center text-center">
            <div className="relative flex items-center justify-center h-28 w-28">
              {(aiState === "listening" || aiState === "thinking" || aiState === "generating") && (
                <span className="absolute inset-0 rounded-full border-2 border-[#5546E8]/40 animate-pulse-ring" />
              )}
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#5546E8]/10 border border-[#5546E8]/30 text-[#5546E8] dark:text-[#A5B4FC]">
                <Sparkles className="h-8 w-8" />
              </div>
            </div>

            <p className="mt-3 text-sm font-semibold">InterviewAI Lead</p>
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] px-3 py-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <span
                className={`h-2 w-2 rounded-full ${
                  aiState === "listening"
                    ? "bg-[#16A34A]"
                    : aiState === "thinking" || aiState === "generating"
                    ? "bg-[#F59E0B]"
                    : "bg-[#5546E8]"
                }`}
              />
              <span>{AI_STATE_LABEL[aiState]}</span>
            </div>
          </div>

          {/* Prominent Question Card */}
          <div className="lg:col-span-8 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <Badge variant="indigo">Current Question</Badge>
              <h1 className="mt-4 text-lg sm:text-2xl font-semibold tracking-tight leading-snug">
                {questions[currentIdx]}
              </h1>
            </div>

            {/* Waveform Visualization */}
            <div className="mt-8 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                  {isRecording ? "Recording audio..." : "Audio capture idle"}
                </span>
                <span className="text-[11px] font-mono text-[#64748B]">
                  {micEnabled ? "Mic active" : "Mic muted"}
                </span>
              </div>

              <div className="flex items-center justify-center gap-1.5 h-10">
                {WAVE_HEIGHTS.map((h, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-full transition-all ${
                      isRecording
                        ? "bg-[#5546E8] animate-wave-bar"
                        : "bg-[#CBD5E1] dark:bg-[#334155]"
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

        {/* Response Controls & Text Alternative */}
        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4">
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
                  micEnabled ? <Mic className="h-4 w-4 text-[#16A34A]" /> : <MicOff className="h-4 w-4 text-[#EF4444]" />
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

            <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <Keyboard className="h-3.5 w-3.5" />
              Or type your answer below
            </span>
          </div>

          <textarea
            rows={4}
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            placeholder="Type your structured answer here, or use Start Recording above..."
            className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-3.5 text-sm text-[#172033] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#5546E8] focus:outline-none focus:ring-2 focus:ring-[#5546E8]/20"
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
        onConfirm={() => router.push("/dashboard/interviews/results/int-101")}
        title="End interview early?"
        description="Your answered questions will be saved and you will be taken to the results summary."
        confirmLabel="End & View Results"
        variant="danger"
      />
    </div>
  );
}

export default function LiveInterviewPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19]" />}>
      <LiveInterviewContent />
    </Suspense>
  );
}
