"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Mic,
  BarChart3,
  FileSearch,
  Check,
  ChevronDown,
  Sun,
  Moon,
  Menu,
  X,
  Play,
  Sparkles,
  ShieldCheck,
  Clock,
  TrendingUp,
} from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useTheme } from "@/components/providers/ThemeProvider";

const FEATURES = [
  {
    icon: Mic,
    title: "AI Mock Interviews",
    description:
      "Simulate realistic technical, system design, and behavioral rounds tailored to your target role, experience level, and resume.",
    bullets: ["Voice & text response modes", "Adaptive follow-up questions", "Role-specific rubrics"],
  },
  {
    icon: BarChart3,
    title: "Intelligent Performance Feedback",
    description:
      "Separate objective delivery metrics—speaking pace, filler words, and pause duration—from deep AI answer evaluation.",
    bullets: ["Question-by-question scoring", "Suggested model answers", "Communication pacing trends"],
  },
  {
    icon: FileSearch,
    title: "ATS Resume Analyzer",
    description:
      "Benchmark your resume against real job descriptions to uncover missing keywords, formatting risks, and skill gaps.",
    bullets: ["ATS compatibility score", "Skill Gap Analysis matrix", "Actionable bullet rewrites"],
  },
];

const STEPS = [
  {
    step: "01",
    title: "Configure Your Target Round",
    description:
      "Pick your role, difficulty, and interview type—or toggle resume personalization to tailor questions to your background.",
  },
  {
    step: "02",
    title: "Practice in a Focused Studio",
    description:
      "Respond via microphone with real-time waveform capture or type your answer in a calm, distraction-free interview room.",
  },
  {
    step: "03",
    title: "Review Actionable Diagnostics",
    description:
      "Inspect your overall score, measured speaking metrics, and AI-rewritten model answers to close gaps before the real interview.",
  },
];

const SAMPLE_TESTIMONIALS = [
  {
    quote:
      "The breakdown between my actual speaking pace and the technical completeness of my system design answers helped me fix habits I didn't know I had.",
    name: "Priya Nair",
    role: "Backend Engineer Candidate",
    metric: "+19% score in 2 weeks",
  },
  {
    quote:
      "Using the Skill Gap Analysis before applying saved me hours. I updated three project bullets and immediately started getting more recruiter screens.",
    name: "Marcus Chen",
    role: "CS New Grad, Class of 2026",
    metric: "86 ATS match achieved",
  },
  {
    quote:
      "Clean, fast, and no fluff. The behavioral STAR feedback pushed me to quantify my outcomes instead of rambling on setup.",
    name: "Elena Rostova",
    role: "Data Analyst",
    metric: "14 mock rounds completed",
  },
];

const FAQS = [
  {
    q: "How does InterviewAI evaluate my answers?",
    a: "We separate objective, measured signals—like speaking speed (WPM), response duration, pause length, and filler word count—from AI-generated qualitative assessments of technical accuracy, relevance, and completeness.",
  },
  {
    q: "Can I practice without using a microphone?",
    a: "Yes. Every live mock interview supports both voice recording with live waveform visualization and a clean text response mode so you can practice anywhere.",
  },
  {
    q: "What file formats does the Resume Analyzer support?",
    a: "You can upload PDF or DOCX resumes, paste a target job description, and receive an ATS compatibility estimate plus a Skill Gap Analysis.",
  },
  {
    q: "Is my interview data private?",
    a: "Yes. You control your recording retention and data privacy preferences directly from Settings, including one-click history deletion.",
  },
];

export default function LandingPage() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [annual, setAnnual] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B0F19] text-[#172033] dark:text-[#F8FAFC]">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] dark:border-[#1E293B] bg-white/85 dark:bg-[#0B0F19]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo href="/" />

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#64748B] dark:text-[#94A3B8]">
            <a href="#features" className="hover:text-[#172033] dark:hover:text-white transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#172033] dark:hover:text-white transition-colors">
              How It Works
            </a>
            <a href="#pricing" className="hover:text-[#172033] dark:hover:text-white transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-[#172033] dark:hover:text-white transition-colors">
              FAQ
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-[#64748B] hover:text-[#172033] dark:hover:text-white transition-colors cursor-pointer"
            >
              {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Login
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                Get Started
              </Button>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenu((m) => !m)}
            aria-label="Toggle navigation"
            className="md:hidden rounded-lg p-2 text-[#64748B]"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="md:hidden border-t border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-4 py-4 space-y-3">
            <a href="#features" onClick={() => setMobileMenu(false)} className="block text-sm font-medium py-1">
              Features
            </a>
            <a href="#how-it-works" onClick={() => setMobileMenu(false)} className="block text-sm font-medium py-1">
              How It Works
            </a>
            <a href="#pricing" onClick={() => setMobileMenu(false)} className="block text-sm font-medium py-1">
              Pricing
            </a>
            <div className="flex items-center gap-2 pt-2">
              <Link href="/login" className="flex-1">
                <Button variant="outline" className="w-full">
                  Login
                </Button>
              </Link>
              <Link href="/signup" className="flex-1">
                <Button className="w-full">Get Started</Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#111827] px-3 py-1 text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                <Sparkles className="h-3.5 w-3.5 text-[#5546E8]" />
                <span>AI Mock Interviews · Speech Diagnostics · ATS Resume Check</span>
              </div>

              <h1 className="mt-6 text-4xl sm:text-5xl lg:text-[56px] font-semibold tracking-tight text-[#172033] dark:text-[#F8FAFC] leading-[1.08]">
                Ace Your Next Interview With AI
              </h1>

              <p className="mt-5 text-base sm:text-lg text-[#64748B] dark:text-[#94A3B8] leading-relaxed max-w-2xl mx-auto">
                Practice smarter, improve your communication, and discover your strengths with personalized AI-powered interview preparation.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link href="/signup">
                  <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                    Start Practicing
                  </Button>
                </Link>
                <a href="#features">
                  <Button variant="outline" size="lg">
                    Explore Features
                  </Button>
                </a>
                <Link href="/dashboard">
                  <Button variant="ghost" size="lg" leftIcon={<Play className="h-3.5 w-3.5" />}>
                    Live Prototype
                  </Button>
                </Link>
              </div>
            </div>

            {/* Product Preview Mockup */}
            <div className="mt-14 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#111827] p-2 sm:p-3 shadow-sm">
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19] overflow-hidden">
                {/* Mock Window Chrome */}
                <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E293B] px-4 py-2.5 bg-[#F8FAFC] dark:bg-[#111827]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E2E8F0] dark:bg-[#334155]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E2E8F0] dark:bg-[#334155]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E2E8F0] dark:bg-[#334155]" />
                  </div>
                  <span className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                    interviewai.app/dashboard/interviews/results
                  </span>
                  <Badge variant="demo">Sample Preview</Badge>
                </div>

                {/* Preview Content */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 sm:p-6">
                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-[#5546E8] dark:text-[#A5B4FC]">
                          Technical Mock · Backend Developer
                        </p>
                        <h3 className="text-base font-semibold mt-0.5">
                          Distributed Systems & Idempotent APIs
                        </h3>
                      </div>
                      <Badge variant="success">Completed</Badge>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] p-4 bg-[#F8FAFC] dark:bg-[#111827]">
                      <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8] mb-2">
                        <span>Question 1 of 5 · System Design</span>
                        <span className="tabular-nums font-mono">01:48</span>
                      </div>
                      <p className="text-sm font-medium text-[#172033] dark:text-[#F8FAFC]">
                        &ldquo;Design an idempotent payment processing API that handles duplicate client retries safely under high concurrency.&rdquo;
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="rounded-md bg-white dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] px-2.5 py-1 text-xs text-[#64748B]">
                          Technical: <strong className="text-[#172033] dark:text-white">91%</strong>
                        </span>
                        <span className="rounded-md bg-white dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] px-2.5 py-1 text-xs text-[#64748B]">
                          Communication: <strong className="text-[#172033] dark:text-white">84%</strong>
                        </span>
                        <span className="rounded-md bg-white dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] px-2.5 py-1 text-xs text-[#64748B]">
                          Pace: <strong className="text-[#172033] dark:text-white">142 WPM</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] p-4 flex flex-col justify-between">
                      <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Overall Score</span>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-3xl font-semibold tabular-nums text-[#5546E8] dark:text-[#818CF8]">88</span>
                        <span className="text-xs text-[#64748B]">/100</span>
                      </div>
                      <span className="mt-2 inline-flex items-center gap-1 text-[11px] text-[#16A34A] font-medium">
                        <TrendingUp className="h-3 w-3" /> +6 pts vs avg
                      </span>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] p-4 flex flex-col justify-between">
                      <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">ATS Resume Match</span>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-3xl font-semibold tabular-nums text-[#172033] dark:text-white">82</span>
                        <span className="text-xs text-[#64748B]">%</span>
                      </div>
                      <span className="mt-2 text-[11px] text-[#64748B]">4 missing keywords</span>
                    </div>

                    <div className="col-span-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] p-4 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-[#172033] dark:text-[#F8FAFC]">
                          Measured Communication
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                          6 filler words · 4 pauses · 94s avg response
                        </p>
                      </div>
                      <Link href="/dashboard">
                        <Button size="sm" variant="outline">
                          Open Demo
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 py-20">
          <div className="max-w-2xl">
            <Badge variant="indigo">Platform Capabilities</Badge>
            <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
              Everything required to go from practice to offer
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#64748B] dark:text-[#94A3B8]">
              Built with the precision of modern developer tools—focused diagnostics, zero clutter.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <Card key={f.title} hover padding="lg" className="flex flex-col justify-between">
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#5546E8]/10 text-[#5546E8] dark:text-[#A5B4FC]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
                    <p className="mt-2 text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                      {f.description}
                    </p>
                  </div>
                  <ul className="mt-5 space-y-2 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-4">
                    {f.bullets.map((b) => (
                      <li key={b} className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                        <Check className="h-3.5 w-3.5 text-[#16A34A] shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="border-y border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827]/60 py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto">
              <Badge variant="blue">Workflow</Badge>
              <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
                How InterviewAI works
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-[#64748B] dark:text-[#94A3B8]">
                A structured three-step loop designed to build measurable confidence before interview day.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
              {STEPS.map((s) => (
                <div
                  key={s.step}
                  className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-6"
                >
                  <span className="font-mono text-xs font-semibold text-[#5546E8] dark:text-[#A5B4FC]">
                    STEP {s.step}
                  </span>
                  <h3 className="mt-2 text-base font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                    {s.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <Badge variant="demo">Sample Testimonials (Demo Content)</Badge>
              <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
                Designed for measurable candidate progress
              </h2>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Illustrative sample stories for product preview.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {SAMPLE_TESTIMONIALS.map((t) => (
              <Card key={t.name} padding="lg" className="flex flex-col justify-between">
                <p className="text-sm text-[#172033] dark:text-[#E2E8F0] leading-relaxed">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div className="mt-6 flex items-center justify-between border-t border-[#E2E8F0] dark:border-[#1E293B] pt-4">
                  <div>
                    <p className="text-xs font-semibold">{t.name}</p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{t.role}</p>
                  </div>
                  <Badge variant="success">{t.metric}</Badge>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* Pricing Section */}
        <section
          id="pricing"
          className="border-y border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827]/60 py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto">
              <Badge variant="indigo">Pricing</Badge>
              <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
                Simple, transparent plans
              </h2>
              <p className="mt-2.5 text-sm text-[#64748B] dark:text-[#94A3B8]">
                Start free and upgrade when you are actively interviewing.
              </p>

              <div className="mt-6 inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-1">
                <button
                  type="button"
                  onClick={() => setAnnual(false)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    !annual
                      ? "bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs"
                      : "text-[#64748B]"
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setAnnual(true)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    annual
                      ? "bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs"
                      : "text-[#64748B]"
                  }`}
                >
                  Annual (Save 20%)
                </button>
              </div>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Free */}
              <Card padding="lg" className="flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-semibold">Free</h3>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Explore mock interviews and basic diagnostics.
                  </p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-3xl font-semibold tabular-nums">$0</span>
                    <span className="text-xs text-[#64748B]">/month</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#16A34A]" /> 3 AI mock interviews / month</li>
                    <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#16A34A]" /> 1 ATS resume scan</li>
                    <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#16A34A]" /> Basic score summary</li>
                  </ul>
                </div>
                <Link href="/signup" className="mt-8 block">
                  <Button variant="outline" className="w-full">Get Started Free</Button>
                </Link>
              </Card>

              {/* Pro */}
              <Card
                padding="lg"
                className="flex flex-col justify-between border-[#5546E8] dark:border-[#6355F5] ring-1 ring-[#5546E8]/20"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold">Pro</h3>
                    <Badge variant="indigo">Most Popular</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    For active job seekers preparing for technical & HR rounds.
                  </p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-3xl font-semibold tabular-nums">${annual ? 19 : 24}</span>
                    <span className="text-xs text-[#64748B]">/month</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#16A34A]" /> Unlimited AI mock interviews</li>
                    <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#16A34A]" /> Full speech & filler word analysis</li>
                    <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#16A34A]" /> Unlimited ATS resume & JD matching</li>
                    <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#16A34A]" /> Question-wise model answers</li>
                  </ul>
                </div>
                <Link href="/signup" className="mt-8 block">
                  <Button className="w-full">Start Pro Trial</Button>
                </Link>
              </Card>

              {/* Premium */}
              <Card padding="lg" className="flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-semibold">Premium</h3>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Deep system design rubrics and priority AI evaluation.
                  </p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-3xl font-semibold tabular-nums">${annual ? 39 : 49}</span>
                    <span className="text-xs text-[#64748B]">/month</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#16A34A]" /> Everything in Pro</li>
                    <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#16A34A]" /> Custom company-style rubrics</li>
                    <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#16A34A]" /> Exportable PDF diagnostic reports</li>
                    <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#16A34A]" /> Priority support</li>
                  </ul>
                </div>
                <Link href="/signup" className="mt-8 block">
                  <Button variant="outline" className="w-full">Choose Premium</Button>
                </Link>
              </Card>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="mx-auto max-w-3xl px-4 sm:px-6 py-20">
          <div className="text-center">
            <Badge variant="neutral">FAQ</Badge>
            <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
              Frequently asked questions
            </h2>
          </div>

          <div className="mt-10 divide-y divide-[#E2E8F0] dark:divide-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="px-5 py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between text-left text-sm font-medium cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#64748B] transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="col-span-2 md:col-span-1">
              <Logo href="/" />
              <p className="mt-3 text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                AI-powered mock interviews, communication diagnostics, and ATS resume evaluation.
              </p>
              <div className="mt-4 flex items-center gap-3 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" /> Private by default</span>
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-[#4385F5]" /> 24/7 Practice</span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC]">
                Product
              </h4>
              <ul className="mt-3 space-y-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                <li><Link href="/dashboard/interviews" className="hover:text-[#172033] dark:hover:text-white">Mock Interviews</Link></li>
                <li><Link href="/dashboard/resume" className="hover:text-[#172033] dark:hover:text-white">Resume Analyzer</Link></li>
                <li><Link href="/dashboard/analytics" className="hover:text-[#172033] dark:hover:text-white">Performance Analytics</Link></li>
                <li><a href="#pricing" className="hover:text-[#172033] dark:hover:text-white">Pricing</a></li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC]">
                Connect
              </h4>
              <ul className="mt-3 space-y-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                <li><a href="https://github.com" target="_blank" rel="noreferrer" className="hover:text-[#172033] dark:hover:text-white">GitHub</a></li>
                <li><a href="https://linkedin.com" target="_blank" rel="noreferrer" className="hover:text-[#172033] dark:hover:text-white">LinkedIn</a></li>
                <li><a href="https://x.com" target="_blank" rel="noreferrer" className="hover:text-[#172033] dark:hover:text-white">X (Twitter)</a></li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC]">
                Legal
              </h4>
              <ul className="mt-3 space-y-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                <li><Link href="/settings" className="hover:text-[#172033] dark:hover:text-white">Privacy Policy</Link></li>
                <li><Link href="/settings" className="hover:text-[#172033] dark:hover:text-white">Terms of Service</Link></li>
                <li><Link href="/dashboard/help" className="hover:text-[#172033] dark:hover:text-white">Support</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <p>© 2026 InterviewAI. All rights reserved.</p>
            <p>Interactive Frontend Prototype · Demo Data</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
