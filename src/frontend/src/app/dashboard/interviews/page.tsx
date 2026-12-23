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
import { Badge } from "@/components/ui/Badge";
import type {
  InterviewCategory,
  JobRole,
  ExperienceLevel,
  DifficultyLevel,
} from "@/lib/demo-data";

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
  const [interviewType, setInterviewType] = useState<InterviewCategory>("Technical");
  const [role, setRole] = useState<JobRole>("Software Engineer");
  const [experience, setExperience] = useState<ExperienceLevel>("Intermediate");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("Medium");
  const [questions, setQuestions] = useState<number>(5);
  const [duration, setDuration] = useState<number>(30);
  const [useResume, setUseResume] = useState<boolean>(true);

  const handleStart = () => {
    const params = new URLSearchParams({
      type: interviewType,
      role,
      level: experience,
      difficulty,
      questions: String(questions),
      duration: String(duration),
      resume: String(useResume),
    });
    router.push(`/dashboard/interviews/live?${params.toString()}`);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Configure Mock Interview
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
            Customize your session parameters for targeted AI questioning and scoring.
          </p>
        </div>
        <Badge variant="indigo">Interactive Setup</Badge>
      </div>

      {/* 1. Interview Type */}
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
                    ? "border-[#5546E8] bg-[#5546E8]/5 ring-1 ring-[#5546E8]/30"
                    : "border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#CBD5E1] dark:hover:border-[#334155]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon
                    className={`h-4 w-4 ${
                      active ? "text-[#5546E8]" : "text-[#64748B]"
                    }`}
                  />
                  {active && (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#5546E8] text-white">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm font-semibold">{t.title}</p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">{t.desc}</p>
              </button>
            );
          })}
        </div>
      </Card>

      {/* 2. Target Job Role */}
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
                    ? "border-[#5546E8] bg-[#5546E8]/5 ring-1 ring-[#5546E8]/30"
                    : "border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#CBD5E1] dark:hover:border-[#334155]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? "text-[#5546E8]" : "text-[#64748B]"}`}
                />
                <p className="mt-2.5 text-sm font-semibold">{r.value}</p>
                <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">{r.desc}</p>
              </button>
            );
          })}
        </div>
      </Card>

      {/* 3. Experience Level & Difficulty */}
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
                      ? "border-[#5546E8] bg-[#5546E8] text-white"
                      : "border-[#E2E8F0] dark:border-[#1E293B] text-[#64748B] dark:text-[#94A3B8] hover:text-[#172033] dark:hover:text-white"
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
                      ? "border-[#5546E8] bg-[#5546E8] text-white"
                      : "border-[#E2E8F0] dark:border-[#1E293B] text-[#64748B] dark:text-[#94A3B8] hover:text-[#172033] dark:hover:text-white"
                  }`}
                >
                  {diff}
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {/* 4. Questions, Duration & Resume Personalization */}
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
                      ? "border-[#5546E8] bg-[#5546E8]/10 text-[#5546E8] dark:text-[#A5B4FC]"
                      : "border-[#E2E8F0] dark:border-[#1E293B] text-[#64748B]"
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
                      ? "border-[#5546E8] bg-[#5546E8]/10 text-[#5546E8] dark:text-[#A5B4FC]"
                      : "border-[#E2E8F0] dark:border-[#1E293B] text-[#64748B]"
                  }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-4">
          <div className="flex items-start gap-3">
            <FileCheck2 className="h-5 w-5 text-[#5546E8] mt-0.5" />
            <div>
              <p className="text-sm font-medium">Resume-based personalization</p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Tailor follow-up questions to projects and skills in{" "}
                <span className="font-medium text-[#172033] dark:text-white">
                  Alex_Morgan_SWE_Resume_2026.pdf
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={useResume}
            onClick={() => setUseResume((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              useResume ? "bg-[#5546E8]" : "bg-[#CBD5E1] dark:bg-[#334155]"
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

      {/* Summary & Start */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-5">
        <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
          <span className="font-semibold text-[#172033] dark:text-[#F8FAFC]">
            {interviewType} · {role}
          </span>{" "}
          · {experience} · {difficulty} · {questions} questions ({duration} min)
        </div>
        <Button
          size="lg"
          onClick={handleStart}
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          Start Interview
        </Button>
      </div>
    </div>
  );
}
