"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Download,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  Activity,
  Sparkles,
  Clock,
  Mic,
  FileDown,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CircularScore } from "@/components/ui/CircularScore";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/providers/ToastProvider";
import { apiRequest } from "@/lib/api";
import { generateInterviewReportPdf, type PdfExportOptions } from "@/lib/pdf-report";
import type { InterviewReport } from "@/lib/types";

function InterviewResultsContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { toast } = useToast();
  const [record, setRecord] = useState<InterviewReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedQ, setExpandedQ] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [pdfOpts, setPdfOpts] = useState<PdfExportOptions>({
    includeScores: true,
    includeAiFeedback: true,
    includeCommunication: true,
    includeQuestions: true,
    includeSuggestedAnswers: true,
  });

  useEffect(() => {
    if (!id) {
      queueMicrotask(() => {
        setLoading(false);
        setError("No interview session ID provided.");
      });
      return;
    }
    let active = true;
    apiRequest<InterviewReport>(`/api/interviews/${id}`)
      .then((res) => {
        if (active) {
          setRecord(res);
          setExpandedQ(res.questions?.[0]?.id || null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Report not found.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !record) {
    return (
      <ErrorState
        title="Could not load interview report"
        description={error || "Please sign in and try again."}
      />
    );
  }

  const handleDownloadPdf = () => {
    generateInterviewReportPdf(record, pdfOpts);
    setExportOpen(false);
    toast({
      title: "PDF report downloaded",
      description: `${record.id}-interview-report.pdf saved.`,
      type: "success",
    });
  };

  const toggleOpt = (key: keyof PdfExportOptions) => {
    setPdfOpts((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="indigo">{record.category}</Badge>
            <span className="text-xs text-muted-foreground">
              {record.date_label} · {record.duration}
            </span>
          </div>
          <h1 className="mt-2 font-display text-xl sm:text-2xl font-semibold tracking-tight">
            {record.title}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setExportOpen(true)}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            Download PDF
          </Button>
          <Link href="/dashboard/interviews">
            <Button size="sm" leftIcon={<RotateCcw className="h-3.5 w-3.5" />}>
              Practice Again
            </Button>
          </Link>
        </div>
      </div>

      <Card padding="lg">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-3 flex justify-center border-b md:border-b-0 md:border-r border-border pb-5 md:pb-0 md:pr-6">
            <CircularScore score={record.score} label="Overall Score" sublabel={record.role} />
          </div>

          <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <ProgressBar
              label="Technical Knowledge"
              value={record.sub_scores?.technical || 0}
              color="primary"
            />
            <ProgressBar
              label="Communication"
              value={record.sub_scores?.communication || 0}
              color="secondary"
            />
            <ProgressBar
              label="Answer Relevance"
              value={record.sub_scores?.relevance || 0}
              color="success"
            />
            <ProgressBar
              label="Answer Completeness"
              value={record.sub_scores?.completeness || 0}
              color="primary"
            />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary-text" />
              <h2 className="text-base font-semibold">AI Feedback</h2>
            </div>
            <Badge variant="indigo">Cohere AI Assessment</Badge>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Overall Assessment
            </h3>
            <p className="mt-1.5 text-sm text-foreground leading-relaxed">
              {record.ai_feedback?.overall_assessment}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-xl border border-border bg-surface-muted/40 p-4">
              <h4 className="text-xs font-semibold text-primary-text flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Strengths
              </h4>
              <ul className="mt-2.5 space-y-2 text-xs text-foreground">
                {(record.ai_feedback?.strengths || []).map((s) => (
                  <li key={s} className="leading-relaxed">
                    • {s}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-border bg-surface-muted/40 p-4">
              <h4 className="text-xs font-semibold text-warning flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" />
                Areas for Improvement
              </h4>
              <ul className="mt-2.5 space-y-2 text-xs text-foreground">
                {(record.ai_feedback?.improvements || []).map((imp) => (
                  <li key={imp} className="leading-relaxed">
                    • {imp}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary-text" />
            <h2 className="text-base font-semibold">Communication Analysis</h2>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Actual Measured Metrics
              </span>
              <Badge variant="success">Measured</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-surface-muted/40 p-3">
                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Mic className="h-3 w-3" /> Speaking Speed
                </span>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                  {record.measured_communication?.speaking_speed_wpm ?? 0} WPM
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface-muted/40 p-3">
                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Avg Response
                </span>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                  {record.measured_communication?.average_response_seconds ?? 0}s
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface-muted/40 p-3">
                <span className="text-[11px] text-muted-foreground">Filler Word Count</span>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                  {record.measured_communication?.filler_word_count ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface-muted/40 p-3">
                <span className="text-[11px] text-muted-foreground">Pause Analysis</span>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                  {record.measured_communication?.pause_count ?? 0} (max{" "}
                  {record.measured_communication?.longest_pause_seconds ?? 0}s)
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Qualitative Delivery Note
              </span>
              <Badge variant="indigo">AI-Generated</Badge>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {record.ai_feedback?.communication_qualitative}
            </p>
          </div>
        </Card>
      </div>

      <Card padding="lg">
        <h2 className="text-base font-semibold mb-4">Question-wise Analysis</h2>
        <div className="space-y-3">
          {record.questions.map((q, idx) => {
            const open = expandedQ === q.id;
            return (
              <div key={q.id} className="rounded-xl border border-border overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedQ(open ? null : q.id)}
                  className="w-full flex items-center justify-between gap-4 px-4 py-3.5 bg-surface-muted/50 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-semibold text-primary-text">
                      Q{idx + 1}
                    </span>
                    <span className="text-sm font-medium truncate">{q.question}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <Badge variant={q.score >= 85 ? "success" : "indigo"}>{q.score}%</Badge>
                    <ChevronDown
                      className={`h-4 w-4 text-muted-foreground transition-transform ${
                        open ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>

                {open && (
                  <div className="p-4 sm:p-5 space-y-4 bg-surface border-t border-border">
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground">Your Answer</p>
                      <p className="mt-1 text-sm text-foreground leading-relaxed">
                        {q.candidate_answer}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-lg bg-surface-muted/40 p-3.5 border border-border">
                        <p className="text-xs font-semibold text-primary-text">AI Evaluation</p>
                        <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                          {q.ai_evaluation}
                        </p>
                      </div>
                      <div className="rounded-lg bg-surface-muted/40 p-3.5 border border-border">
                        <p className="text-xs font-semibold text-warning">Improvement Suggestion</p>
                        <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                          {q.improvement_suggestion}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-lg border border-primary/25 bg-primary-soft/50 p-3.5">
                      <p className="text-xs font-semibold text-primary-text">
                        Suggested Better Answer
                      </p>
                      <p className="mt-1 text-xs text-foreground leading-relaxed">
                        {q.suggested_better_answer}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export Interview Report (PDF)"
        description="Choose which sections to include in your downloadable PDF."
        maxWidth="md"
      >
        <div className="space-y-3">
          {(
            [
              {
                key: "includeScores",
                label: "Overall & Sub-Scores",
                desc: "Technical, communication, relevance, and completeness scores",
              },
              {
                key: "includeAiFeedback",
                label: "AI Feedback & Strengths",
                desc: "Overall assessment, strengths, and areas for improvement",
              },
              {
                key: "includeCommunication",
                label: "Measured Communication Metrics",
                desc: "WPM, response duration, filler word count, and pause analysis",
              },
              {
                key: "includeQuestions",
                label: "Question-wise Breakdown",
                desc: `${record.questions.length} question(s) with your answers and AI evaluations`,
              },
              {
                key: "includeSuggestedAnswers",
                label: "Suggested Better Answers",
                desc: "Include model reference answers under each question",
              },
            ] as { key: keyof PdfExportOptions; label: string; desc: string }[]
          ).map((item) => (
            <label
              key={item.key}
              className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface-muted/40 p-3 cursor-pointer hover:border-border-strong"
            >
              <div>
                <p className="text-xs font-semibold text-foreground">{item.label}</p>
                <p className="text-[11px] text-muted-foreground">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={pdfOpts[item.key]}
                onChange={() => toggleOpt(item.key)}
                disabled={item.key === "includeSuggestedAnswers" && !pdfOpts.includeQuestions}
                className="mt-0.5 h-4 w-4 accent-primary"
              />
            </label>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setExportOpen(false)}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleDownloadPdf}
            leftIcon={<FileDown className="h-3.5 w-3.5" />}
          >
            Download PDF
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export default function InterviewResultsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <InterviewResultsContent />
    </Suspense>
  );
}
