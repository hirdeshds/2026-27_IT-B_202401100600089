"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Mic,
  FileSearch,
  ChevronDown,
  Sun,
  Moon,
  Menu,
  X,
  Play,
  Terminal,
  Check,
  Activity,
} from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { useTheme } from "@/components/providers/ThemeProvider";

type RoleTab = "Backend" | "SWE" | "AI Eng" | "Data";

const ROLE_PREVIEWS: Record<
  RoleTab,
  {
    prompt: string;
    focus: string;
    wpm: string;
    fillers: string;
    rubricNote: string;
    score: number;
  }
> = {
  Backend: {
    prompt:
      "Design an idempotent payment API that safely handles duplicate client retries under high concurrency.",
    focus: "System Design · Consistency & Locking",
    wpm: "142 WPM",
    fillers: "6 fillers",
    rubricNote: "Covered unique idempotency index & hash check; add TTL cleanup.",
    score: 88,
  },
  SWE: {
    prompt:
      "Walk through how you would diagnose and fix a p99 latency regression after a frontend & API release.",
    focus: "Full-Stack Debugging · Observability",
    wpm: "138 WPM",
    fillers: "4 fillers",
    rubricNote: "Strong trace isolation; quantify database pool wait time earlier.",
    score: 86,
  },
  "AI Eng": {
    prompt:
      "How do you design a hybrid RAG pipeline and evaluate groundedness offline before shipping?",
    focus: "LLM Systems · Retrieval & Evals",
    wpm: "146 WPM",
    fillers: "5 fillers",
    rubricNote: "Clear BM25 + dense reranking; specify MRR / NDCG@k thresholds.",
    score: 85,
  },
  Data: {
    prompt:
      "Write a sessionization query using window functions and explain how you handle NULL timestamps.",
    focus: "SQL · Analytics Engineering",
    wpm: "131 WPM",
    fillers: "7 fillers",
    rubricNote: "Accurate PARTITION BY logic; call out boundary tie-breakers.",
    score: 82,
  },
};

const FAQS = [
  {
    q: "How does InterviewAI separate measured metrics from AI feedback?",
    a: "Delivery signals—speaking speed (WPM), response duration, pause length, and filler word counts—are measured directly from your session. Technical accuracy, relevance, and completeness are evaluated separately by AI rubrics.",
  },
  {
    q: "Can I try a mock interview without creating an account?",
    a: "Yes. Select 'Try a demo interview' to launch the live studio directly, test voice or text responses, and inspect the diagnostic report.",
  },
  {
    q: "Which technical roles are supported?",
    a: "InterviewAI is built first for Software Engineers, Backend Developers, AI Engineers, and Data Analysts, with role-specific question banks and ATS skill-gap benchmarks.",
  },
  {
    q: "Can I practice without a microphone?",
    a: "Yes. Every mock interview supports both microphone recording with waveform capture and a keyboard text-answer mode.",
  },
];

export default function LandingPage() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [activeRole, setActiveRole] = useState<RoleTab>("Backend");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenu, setMobileMenu] = useState(false);

  const preview = ROLE_PREVIEWS[activeRole];

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo href="/" />

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground"
          >
            <a href="#capabilities" className="hover:text-foreground transition-colors">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-foreground transition-colors">
              Workflow
            </a>
            <a href="#faq" className="hover:text-foreground transition-colors">
              FAQ
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/login"
              className="inline-flex h-9 items-center justify-center rounded-lg px-3.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-surface-muted transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
            >
              Sign up free
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenu((m) => !m)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenu}
            className="md:hidden rounded-lg p-2 text-muted-foreground hover:text-foreground"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="md:hidden border-t border-border bg-surface px-4 py-4 space-y-3">
            <a
              href="#capabilities"
              onClick={() => setMobileMenu(false)}
              className="block text-sm font-medium py-1 text-foreground"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              onClick={() => setMobileMenu(false)}
              className="block text-sm font-medium py-1 text-foreground"
            >
              Workflow
            </a>
            <a
              href="#faq"
              onClick={() => setMobileMenu(false)}
              className="block text-sm font-medium py-1 text-foreground"
            >
              FAQ
            </a>
            <div className="flex items-center gap-2 pt-2">
              <Link
                href="/login"
                className="flex-1 inline-flex h-10 items-center justify-center rounded-lg border border-border bg-surface text-sm font-medium text-foreground"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="flex-1 inline-flex h-10 items-center justify-center rounded-lg bg-primary text-sm font-medium text-primary-foreground"
              >
                Sign up free
              </Link>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {/* Asymmetric Split Hero */}
        <section className="border-b border-border bg-surface">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Copy */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  <Terminal className="h-3.5 w-3.5 text-primary-text" />
                  <span>Built for SWE, Backend, AI &amp; Data interviews</span>
                </div>

                <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-foreground leading-[1.08]">
                  Practice technical interviews with measured diagnostics.
                </h1>

                <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl">
                  Rehearse system design, coding, and behavioral rounds. Inspect your actual speaking pace and filler words alongside structured AI rubrics and ATS resume checks.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <Link
                    href="/signup"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
                  >
                    Sign up free
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/dashboard/interviews/live?demo=1&type=Technical&role=Backend+Developer&questions=3"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-5 text-sm font-medium text-foreground hover:bg-surface-muted transition-colors"
                  >
                    <Play className="h-3.5 w-3.5 text-primary-text" />
                    Try a demo interview
                  </Link>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-border text-xs text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-primary-text shrink-0" />
                    <span>Voice &amp; text studio</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-primary-text shrink-0" />
                    <span>WPM &amp; pause metrics</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-primary-text shrink-0" />
                    <span>ATS skill-gap audit</span>
                  </li>
                </ul>
              </div>

              {/* Right Interactive Engineering Preview */}
              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-border bg-surface-muted p-2 sm:p-3">
                  <div className="rounded-xl border border-border bg-surface overflow-hidden">
                    {/* Role Tabs Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-muted/60 px-4 py-2.5">
                      <div className="flex items-center gap-1" role="tablist" aria-label="Role preview">
                        {(["Backend", "SWE", "AI Eng", "Data"] as RoleTab[]).map((tab) => {
                          const active = activeRole === tab;
                          return (
                            <button
                              key={tab}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setActiveRole(tab)}
                              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                                active
                                  ? "bg-primary text-primary-foreground"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {tab}
                            </button>
                          );
                        })}
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        Sample Diagnostic
                      </span>
                    </div>

                    {/* Question & Diagnostics */}
                    <div className="p-5 space-y-4">
                      <div>
                        <span className="font-mono text-[11px] font-medium text-primary-text">
                          {preview.focus}
                        </span>
                        <p className="mt-1.5 text-sm font-medium text-foreground leading-snug">
                          &ldquo;{preview.prompt}&rdquo;
                        </p>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="rounded-lg border border-border bg-surface-muted/50 p-3">
                          <span className="text-[11px] text-muted-foreground block">
                            Rubric Score
                          </span>
                          <span className="mt-1 block font-mono text-lg font-semibold tabular-nums text-primary-text">
                            {preview.score}/100
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-surface-muted/50 p-3">
                          <span className="text-[11px] text-muted-foreground block">
                            Measured Pace
                          </span>
                          <span className="mt-1 block font-mono text-sm font-semibold tabular-nums text-foreground">
                            {preview.wpm}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-surface-muted/50 p-3">
                          <span className="text-[11px] text-muted-foreground block">
                            Filler Words
                          </span>
                          <span className="mt-1 block font-mono text-sm font-semibold tabular-nums text-foreground">
                            {preview.fillers}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-lg border border-border bg-background p-3.5 flex items-start gap-2.5">
                        <Activity className="h-4 w-4 text-primary-text mt-0.5 shrink-0" />
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            AI Rubric Note
                          </span>
                          <p className="mt-0.5 text-xs text-foreground leading-relaxed">
                            {preview.rubricNote}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Varied Capability Sections */}
        <section id="capabilities" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20 space-y-12">
          <div className="max-w-2xl">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-primary-text">
              Core Capabilities
            </span>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Built around how engineering interviews are actually graded.
            </h2>
          </div>

          {/* Alternating 2-column feature layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 rounded-2xl border border-border bg-surface p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary-text">
                  <Mic className="h-4 w-4" />
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
                  Distraction-Free Mock Interview Studio
                </h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed max-w-xl">
                  Configure technical, behavioral, or mixed sessions for SWE, Backend, AI, or Data roles. Answer by voice with live waveform capture or switch to text mode anytime.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="rounded-md bg-surface-muted px-2.5 py-1">3–10 questions</span>
                  <span className="rounded-md bg-surface-muted px-2.5 py-1">Easy / Medium / Hard</span>
                  <span className="rounded-md bg-surface-muted px-2.5 py-1">Resume-aware prompts</span>
                </div>
                <Link
                  href="/dashboard/interviews/live?demo=1&type=Technical&role=Software+Engineer&questions=3"
                  className="text-xs font-medium text-primary-text hover:underline inline-flex items-center gap-1"
                >
                  Open studio <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-border bg-surface p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary-text">
                  <FileSearch className="h-4 w-4" />
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
                  ATS &amp; Skill-Gap Resume Check
                </h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  Compare your PDF/DOCX resume against a target job description to pinpoint missing infrastructure, language, and observability keywords before you apply.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-border">
                <Link
                  href="/dashboard/resume"
                  className="text-xs font-medium text-primary-text hover:underline inline-flex items-center gap-1"
                >
                  Inspect Resume Analyzer <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="border-y border-border bg-surface py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              From setup to targeted revision
            </h2>
            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  num: "01",
                  title: "Select role & rubric",
                  body: "Pick SWE, Backend, AI Engineer, or Data Analyst, set difficulty, and optionally ground prompts in your resume.",
                },
                {
                  num: "02",
                  title: "Record or write responses",
                  body: "Answer under a live session timer with clear listening, thinking, and next-question state indicators.",
                },
                {
                  num: "03",
                  title: "Audit delivery & depth",
                  body: "Review measured WPM, pauses, and filler counts alongside question-by-question model answers.",
                },
              ].map((step) => (
                <div key={step.num} className="border-l-2 border-primary pl-5 py-1">
                  <span className="font-mono text-xs font-semibold text-primary-text">
                    {step.num}
                  </span>
                  <h3 className="mt-1.5 font-display text-base font-semibold text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl px-4 sm:px-6 py-16 sm:py-20">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground text-center">
            Frequently asked questions
          </h2>

          <div className="mt-8 divide-y divide-border rounded-xl border border-border bg-surface">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="px-5 py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-sm font-medium text-foreground cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer (no generic social links; real /privacy and /terms routes) */}
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <Logo href="/" />
              <p className="mt-2 text-xs text-muted-foreground">
                Technical &amp; behavioral interview preparation for engineering candidates.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs text-muted-foreground">
              <Link href="/dashboard/interviews" className="hover:text-foreground">
                Mock Interviews
              </Link>
              <Link href="/dashboard/resume" className="hover:text-foreground">
                Resume Analyzer
              </Link>
              <Link href="/dashboard/help" className="hover:text-foreground">
                Help &amp; Support
              </Link>
              <Link href="/privacy" className="hover:text-foreground">
                Privacy (Draft)
              </Link>
              <Link href="/terms" className="hover:text-foreground">
                Terms (Draft)
              </Link>
            </div>
          </div>

          <div className="mt-8 border-t border-border pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
            <p>© 2026 InterviewAI</p>
            <p>Sample metrics in demo views are clearly labeled.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
