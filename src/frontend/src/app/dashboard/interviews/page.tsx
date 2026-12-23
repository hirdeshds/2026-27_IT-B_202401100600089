"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Code2,
  Users,
  Layers,
  Briefcase,
  Cpu,
  Database,
  Server,
  ArrowRight,
  FileCheck2,
  Check,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/providers/ToastProvider";
import { apiRequest } from "@/lib/api";
import type {
  InterviewCategory,
  JobRole,
  ExperienceLevel,
  DifficultyLevel,
} from "@/lib/types";

const INTERVIEW_TYPES: {
  value: InterviewCategory;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    value: "Technical",
    title: "Technical",
    desc: "Architecture, algorithms, and domain depth.",
    icon: Code2,
  },
  {
    value: "HR / Behavioral",
    title: "HR / Behavioral",
    desc: "STAR storytelling, leadership, and conflict.",
    icon: Users,
  },
  {
    value: "Mixed",
    title: "Mixed Round",
    desc: "Balanced technical + behavioral screening.",
    icon: Layers,
  },
];

const ROLES: {
  value: JobRole;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: "Software Engineer", desc: "Full-stack, DSA & web systems", icon: Briefcase },
  { value: "AI Engineer", desc: "LLMs, RAG, evals & MLOps", icon: Cpu },
  { value: "Data Analyst", desc: "SQL, metrics, experimentation", icon: Database },
  { value: "Backend Developer", desc: "APIs, concurrency & storage", icon: Server },
];

const EXPERIENCE_LEVELS: ExperienceLevel[] = ["Beginner", "Intermediate", "Advanced"];
const DIFFICULTIES: DifficultyLevel[] = ["Easy", "Medium", "Hard"];
const QUESTION_COUNTS = [3, 5, 8, 10];
const DURATIONS = [15, 30, 45, 60];

export default function InterviewSetupPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [interviewType, setInterviewType] = useState<InterviewCategory>("Technical");
  const [role, setRole] = useState<JobRole>("Software Engineer");
  const [experience, setExperience] = useState<ExperienceLevel>("Intermediate");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("Medium");
  const [questions, setQuestions] = useState<number>(5);
  const [duration, setDuration] = useState<number>(30);
  const [useResume, setUseResume] = useState<boolean>(false);
  const [starting, setStarting] = useState(false);

  const handleStart = async () => {
    setStarting(true);
    try {
      const res = await apiRequest<{
        session_id: string;
        questions: { id: string; question: string; topic: string }[];
      }>("/api/interviews/start", {
        method: "POST",
        body: JSON.stringify({
          category: interviewType,
          role,
          experience_level: experience,
          difficulty,
          question_count: questions,
          duration_minutes: duration,
          use_resume: useResume,
        }),
      });
      sessionStorage.setItem(
        `live_session_${res.session_id}`,
        JSON.stringify({
          session_id: res.session_id,
          category: interviewType,
          role,
          questions: res.questions,
        })
      );
      router.push(`/dashboard/interviews/live?sessionId=${res.session_id}`);
    } catch (err) {
      toast({
        title: "Could not start interview",
        description: err instanceof Error ? err.message : "Sign in and check backend connection.",
        type: "error",
      });
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight">
          Configure Mock Interview
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Customize your session parameters for Cohere AI question generation and scoring.
        </p>
      </div>

      <Card padding="lg">
        <h2 className="text-sm font-semibold mb-3">1. Interview Type</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {INTERVIEW_TYPES.map((t) => {
            const Icon = t.icon;
            const active = interviewType === t.value;
            return (
              <button
                key={t.value}
                type="button"
                onClick={() => setInterviewType(t.value)}
                className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
                  active
                    ? "border-primary bg-primary-soft ring-1 ring-primary/30"
                    : "border-border hover:border-border-strong"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon className={`h-4 w-4 ${active ? "text-primary-text" : "text-muted-foreground"}`} />
                  {active && (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm font-semibold">{t.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t.desc}</p>
              </button>
            );
          })}
        </div>
      </Card>

      <Card padding="lg">
        <h2 className="text-sm font-semibold mb-3">2. Target Job Role</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ROLES.map((r) => {
            const Icon = r.icon;
            const active = role === r.value;
            return (
              <button
                key={r.value}
                type="button"
                onClick={() => setRole(r.value)}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  active
                    ? "border-primary bg-primary-soft ring-1 ring-primary/30"
                    : "border-border hover:border-border-strong"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-primary-text" : "text-muted-foreground"}`} />
                <p className="mt-2.5 text-sm font-semibold">{r.value}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{r.desc}</p>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card padding="lg">
          <h2 className="text-sm font-semibold mb-3">3. Experience Level</h2>
          <div className="grid grid-cols-3 gap-2.5">
            {EXPERIENCE_LEVELS.map((lvl) => {
              const active = experience === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setExperience(lvl)}
                  className={`rounded-lg border py-2.5 px-3 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </Card>

        <Card padding="lg">
          <h2 className="text-sm font-semibold mb-3">4. Difficulty</h2>
          <div className="grid grid-cols-3 gap-2.5">
            {DIFFICULTIES.map((diff) => {
              const active = difficulty === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficulty(diff)}
                  className={`rounded-lg border py-2.5 px-3 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {diff}
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      <Card padding="lg" className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h2 className="text-sm font-semibold mb-2.5">5. Number of Questions</h2>
            <div className="grid grid-cols-4 gap-2">
              {QUESTION_COUNTS.map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setQuestions(cnt)}
                  className={`rounded-lg border py-2 text-xs font-medium tabular-nums transition-all cursor-pointer ${
                    questions === cnt
                      ? "border-primary bg-primary-soft text-primary-text"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {cnt} Qs
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold mb-2.5">6. Interview Duration</h2>
            <div className="grid grid-cols-4 gap-2">
              {DURATIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDuration(mins)}
                  className={`rounded-lg border py-2 text-xs font-medium tabular-nums transition-all cursor-pointer ${
                    duration === mins
                      ? "border-primary bg-primary-soft text-primary-text"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/50 p-4">
          <div className="flex items-start gap-3">
            <FileCheck2 className="h-5 w-5 text-primary-text mt-0.5" />
            <div>
              <p className="text-sm font-medium">Resume-based personalization</p>
              <p className="text-xs text-muted-foreground">
                Tailor questions to your latest analyzed resume stored in MongoDB
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={useResume}
            onClick={() => setUseResume((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              useResume ? "bg-primary" : "bg-border-strong"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                useResume ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </Card>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5">
        <div className="text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">
            {interviewType} · {role}
          </span>{" "}
          · {experience} · {difficulty} · {questions} questions ({duration} min)
        </div>
        <Button
          size="lg"
          loading={starting}
          onClick={handleStart}
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          Start Interview
        </Button>
      </div>
    </div>
  );
}
