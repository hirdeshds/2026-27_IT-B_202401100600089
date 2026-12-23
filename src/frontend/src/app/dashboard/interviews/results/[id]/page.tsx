"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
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
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CircularScore } from "@/components/ui/CircularScore";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { DEMO_INTERVIEWS } from "@/lib/demo-data";
import { useToast } from "@/components/providers/ToastProvider";

export default function InterviewResultsPage() {
  const params = useParams<{ id: string }>();
  const { toast } = useToast();
  const record =
    DEMO_INTERVIEWS.find((i) => i.id === params?.id) || DEMO_INTERVIEWS[0];

  const [expandedQ, setExpandedQ] = useState<string | null>(
    record.questions[0]?.id || null
  );

  const handleDownload = () => {
    const content = `InterviewAI Report — ${record.title}\nDate: ${record.date}\nOverall Score: ${record.score}/100\n\nOverall Assessment:\n${record.aiFeedback.overallAssessment}`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${record.id}-report.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast({
      title: "Report downloaded",
      description: `${record.id}-report.txt saved.`,
      type: "success",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="indigo">{record.category}</Badge>
            <Badge variant="demo">Demo Report</Badge>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              {record.date} · {record.duration}
            </span>
          </div>
          <h1 className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight">
            {record.title}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownload}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            Download Report
          </Button>
          <Link href="/dashboard/interviews">
            <Button size="sm" leftIcon={<RotateCcw className="h-3.5 w-3.5" />}>
              Practice Again
            </Button>
          </Link>
        </div>
      </div>

      {/* Overall & Sub-scores */}
      <Card padding="lg">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-3 flex justify-center border-b md:border-b-0 md:border-r border-[#E2E8F0] dark:border-[#1E293B] pb-5 md:pb-0 md:pr-6">
            <CircularScore
              score={record.score}
              label="Overall Score"
              sublabel={record.role}
            />
          </div>

          <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <ProgressBar
              label="Technical Knowledge"
              value={record.subScores.technical}
              color="primary"
            />
            <ProgressBar
              label="Communication"
              value={record.subScores.communication}
              color="secondary"
            />
            <ProgressBar
              label="Answer Relevance"
              value={record.subScores.relevance}
              color="success"
            />
            <ProgressBar
              label="Answer Completeness"
              value={record.subScores.completeness}
              color="primary"
            />
          </div>
        </div>
      </Card>

      {/* AI Feedback */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#5546E8]" />
              <h2 className="text-base font-semibold">AI Feedback</h2>
            </div>
            <Badge variant="indigo">AI-Generated Assessment</Badge>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
              Overall Assessment
            </h3>
            <p className="mt-1.5 text-sm text-[#172033] dark:text-[#E2E8F0] leading-relaxed">
              {record.aiFeedback.overallAssessment}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-xl border border-[#16A34A]/20 bg-[#16A34A]/5 p-4">
              <h4 className="text-xs font-semibold text-[#15803D] dark:text-[#86EFAC] flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Strengths
              </h4>
              <ul className="mt-2.5 space-y-2 text-xs text-[#172033] dark:text-[#E2E8F0]">
                {record.aiFeedback.strengths.map((s) => (
                  <li key={s} className="leading-relaxed">
                    • {s}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[#F59E0B]/25 bg-[#F59E0B]/5 p-4">
              <h4 className="text-xs font-semibold text-[#B45309] dark:text-[#FDE68A] flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" />
                Areas for Improvement
              </h4>
              <ul className="mt-2.5 space-y-2 text-xs text-[#172033] dark:text-[#E2E8F0]">
                {record.aiFeedback.improvements.map((imp) => (
                  <li key={imp} className="leading-relaxed">
                    • {imp}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>

        {/* Communication Analysis: Measured vs AI Qualitative */}
        <Card padding="lg" className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#4385F5]" />
              <h2 className="text-base font-semibold">Communication Analysis</h2>
            </div>
          </div>

          {/* Measured Metrics */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Actual Measured Metrics
              </span>
              <Badge variant="success">Measured</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-3">
                <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                  <Mic className="h-3 w-3" /> Speaking Speed
                </span>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {record.measuredCommunication.speakingSpeedWpm} WPM
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-3">
                <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Avg Response
                </span>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {record.measuredCommunication.averageResponseSeconds}s
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-3">
                <span className="text-[11px] text-[#64748B]">Filler Word Count</span>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {record.measuredCommunication.fillerWordCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-3">
                <span className="text-[11px] text-[#64748B]">Pause Analysis</span>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {record.measuredCommunication.pauseCount} (max{" "}
                  {record.measuredCommunication.longestPauseSeconds}s)
                </p>
              </div>
            </div>
          </div>

          {/* Qualitative AI Assessment */}
          <div className="border-t border-[#E2E8F0] dark:border-[#1E293B] pt-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Qualitative Delivery Note
              </span>
              <Badge variant="indigo">AI-Generated</Badge>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
              {record.aiFeedback.communicationQualitative}
            </p>
          </div>
        </Card>
      </div>

      {/* Question-wise Analysis */}
      <Card padding="lg">
        <h2 className="text-base font-semibold mb-4">Question-wise Analysis</h2>
        {record.questions.length === 0 ? (
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
            Detailed question transcripts are available for full-length recorded sessions.
          </p>
        ) : (
          <div className="space-y-3">
            {record.questions.map((q, idx) => {
              const open = expandedQ === q.id;
              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedQ(open ? null : q.id)}
                    className="w-full flex items-center justify-between gap-4 px-4 py-3.5 bg-[#F8FAFC] dark:bg-[#0B0F19] text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs font-semibold text-[#5546E8]">
                        Q{idx + 1}
                      </span>
                      <span className="text-sm font-medium truncate">{q.question}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <Badge variant={q.score >= 85 ? "success" : "indigo"}>
                        {q.score}%
                      </Badge>
                      <ChevronDown
                        className={`h-4 w-4 text-[#64748B] transition-transform ${
                          open ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {open && (
                    <div className="p-4 sm:p-5 space-y-4 bg-white dark:bg-[#111827] border-t border-[#E2E8F0] dark:border-[#1E293B]">
                      <div>
                        <p className="text-xs font-semibold text-[#64748B]">Your Answer</p>
                        <p className="mt-1 text-sm text-[#172033] dark:text-[#E2E8F0] leading-relaxed">
                          {q.candidateAnswer}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0B0F19] p-3.5 border border-[#E2E8F0] dark:border-[#1E293B]">
                          <p className="text-xs font-semibold text-[#5546E8]">
                            AI Evaluation
                          </p>
                          <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                            {q.aiEvaluation}
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0B0F19] p-3.5 border border-[#E2E8F0] dark:border-[#1E293B]">
                          <p className="text-xs font-semibold text-[#B45309] dark:text-[#FDE68A]">
                            Improvement Suggestion
                          </p>
                          <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                            {q.improvementSuggestion}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#16A34A]/25 bg-[#16A34A]/5 p-3.5">
                        <p className="text-xs font-semibold text-[#15803D] dark:text-[#86EFAC]">
                          Suggested Better Answer
                        </p>
                        <p className="mt-1 text-xs text-[#172033] dark:text-[#E2E8F0] leading-relaxed">
                          {q.suggestedBetterAnswer}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
