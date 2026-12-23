import React from "react";
import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { Badge } from "@/components/ui/Badge";

export const metadata = {
  title: "Terms of Service (Draft)",
  description: "Draft Terms of Service for InterviewAI.",
};

export default function TermsDraftPage() {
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
        <h1 className="font-display text-3xl font-bold tracking-tight">Terms of Service (Draft)</h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          This draft governs the use of InterviewAI for mock interview preparation and resume analysis. Please review and finalize with legal counsel before public release.
        </p>
        <section className="space-y-2">
          <h2 className="text-base font-semibold">1. Educational &amp; Practice Use</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            InterviewAI provides simulated technical and behavioral practice. AI evaluations and ATS estimates are advisory and do not guarantee employment outcomes.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-semibold">2. Account Responsibility</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            You are responsible for safeguarding your account credentials and ensuring you have rights to upload any resume content submitted for analysis.
          </p>
        </section>
      </main>
    </div>
  );
}
