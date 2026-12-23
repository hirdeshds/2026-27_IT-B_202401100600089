import React from "react";
import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { Badge } from "@/components/ui/Badge";

export const metadata = {
  title: "Privacy Policy (Draft)",
  description: "Draft Privacy Policy for InterviewAI.",
};

export default function PrivacyDraftPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Logo href="/" />
          <Link href="/" className="text-xs font-medium text-primary-text hover:underline">
            Back to home
          </Link>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-6">
        <div className="flex items-center gap-3">
          <Badge variant="warning">DRAFT FOR REVIEW</Badge>
          <span className="text-xs text-muted-foreground">Last updated: Dec 2026</span>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Privacy Policy (Draft)</h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          This draft outlines how InterviewAI handles account information, interview transcripts, audio preferences, and uploaded resumes stored in MongoDB and cached in Redis. Please review and customize with legal counsel prior to production launch.
        </p>
        <section className="space-y-2">
          <h2 className="text-base font-semibold">1. Data We Collect</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Account details (name, email, hashed password), mock interview responses, and uploaded resume text used for ATS analysis and personalized questioning.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-semibold">2. LLM Processing</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Interview answers and resume excerpts are sent to the Cohere AI API to generate evaluations and skill-gap feedback.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-semibold">3. Deletion &amp; Control</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            You can delete individual interview sessions from Interview History and toggle audio retention in Settings.
          </p>
        </section>
      </main>
    </div>
  );
}
