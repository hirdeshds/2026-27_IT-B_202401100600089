"use client";

import React, { useState } from "react";
import {
  Upload,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  BarChart2,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Dropdown } from "@/components/ui/Dropdown";
import { CircularScore } from "@/components/ui/CircularScore";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Skeleton } from "@/components/ui/States";
import { DEMO_RESUME_ANALYSIS } from "@/lib/demo-data";
import { useToast } from "@/components/providers/ToastProvider";

const ROLE_OPTIONS = [
  { value: "Software Engineer", label: "Software Engineer" },
  { value: "Backend Developer", label: "Backend Developer" },
  { value: "AI Engineer", label: "AI Engineer" },
  { value: "Data Analyst", label: "Data Analyst" },
];

export default function ResumeAnalyzerPage() {
  const { toast } = useToast();
  const [fileName, setFileName] = useState<string>(DEMO_RESUME_ANALYSIS.fileName);
  const [targetRole, setTargetRole] = useState("Backend Developer");
  const [jobDesc, setJobDesc] = useState(
    "We are looking for a Backend / Software Engineer experienced in TypeScript, Node.js, PostgreSQL, Redis, Docker, Kubernetes, and OpenTelemetry to build scalable distributed APIs."
  );
  const [dragOver, setDragOver] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzed, setAnalyzed] = useState(true);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    toast({
      title: "Resume loaded",
      description: `${file.name} ready for analysis.`,
      type: "info",
    });
  };

  const handleAnalyze = () => {
    setAnalyzing(true);
    setTimeout(() => {
      setAnalyzing(false);
      setAnalyzed(true);
      toast({
        title: "Analysis complete",
        description: "ATS score and Skill Gap Analysis updated.",
        type: "success",
      });
    }, 900);
  };

  const data = DEMO_RESUME_ANALYSIS;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            ATS Resume Analyzer
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
            Evaluate ATS compatibility, keyword match, and skill gaps against your target role.
          </p>
        </div>
        <Badge variant="demo">Demo Analysis</Badge>
      </div>

      {/* Upload & Job Description Input */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-5 space-y-4">
          <h2 className="text-sm font-semibold">1. Upload Resume (PDF / DOCX)</h2>
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFilePick(e.dataTransfer.files?.[0]);
            }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
              dragOver
                ? "border-[#5546E8] bg-[#5546E8]/5"
                : "border-[#CBD5E1] dark:border-[#334155] hover:border-[#5546E8]"
            }`}
          >
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#5546E8]/10 text-[#5546E8]">
              <Upload className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium">
              Drop your resume here, or <span className="text-[#5546E8]">browse</span>
            </p>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
              PDF or DOCX up to 5 MB
            </p>
          </label>

          <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-2 font-medium truncate">
              <FileText className="h-4 w-4 text-[#5546E8] shrink-0" />
              <span className="truncate">{fileName}</span>
            </span>
            <Badge variant="success">Ready</Badge>
          </div>

          <Dropdown
            label="Target Job Role"
            value={targetRole}
            onChange={setTargetRole}
            options={ROLE_OPTIONS}
          />

          <div>
            <label className="mb-1.5 block text-xs font-medium">
              Job Description
            </label>
            <textarea
              rows={4}
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              placeholder="Paste the target job description..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19] p-3 text-xs text-[#172033] dark:text-[#F8FAFC] focus:border-[#5546E8] focus:outline-none focus:ring-2 focus:ring-[#5546E8]/20"
            />
          </div>

          <Button
            className="w-full"
            onClick={handleAnalyze}
            loading={analyzing}
            leftIcon={<Sparkles className="h-4 w-4" />}
          >
            Analyze Resume
          </Button>
        </Card>

        {/* Resume Preview */}
        <Card padding="lg" className="lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Resume Preview</h2>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Extracted Text View
            </span>
          </div>
          <pre className="flex-1 overflow-auto rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-4 font-mono text-xs text-[#172033] dark:text-[#E2E8F0] whitespace-pre-wrap leading-relaxed max-h-[420px]">
            {data.previewText}
          </pre>
        </Card>
      </div>

      {/* Analysis Results */}
      {analyzing ? (
        <Card padding="lg" className="space-y-4">
          <Skeleton className="h-6 w-48" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        </Card>
      ) : (
        analyzed && (
          <div className="space-y-6">
            {/* Score Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Card padding="lg" className="lg:col-span-4 flex items-center justify-around gap-4">
                <CircularScore
                  score={data.atsScore}
                  size={116}
                  label="ATS Compatibility"
                  sublabel="Estimated"
                />
                <CircularScore
                  score={data.skillsMatchPercent}
                  size={116}
                  label="Skills Match"
                  sublabel={targetRole}
                />
              </Card>

              <Card padding="lg" className="lg:col-span-8 space-y-4">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Identified Technical Skills ({data.identifiedSkills.length})
                  </h3>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {data.identifiedSkills.map((skill) => (
                      <Badge key={skill} variant="success">
                        <CheckCircle2 className="h-3 w-3" />
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[#E2E8F0] dark:border-[#1E293B] pt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Missing Required Skills ({data.missingSkills.length})
                  </h3>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {data.missingSkills.map((skill) => (
                      <Badge key={skill} variant="warning">
                        <AlertTriangle className="h-3 w-3" />
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              </Card>
            </div>

            {/* Your Skill Gap Analysis */}
            <Card padding="lg">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <BarChart2 className="h-4 w-4 text-[#5546E8]" />
                  <h2 className="text-base font-semibold">Your Skill Gap Analysis</h2>
                </div>
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Required role benchmark vs. identified resume coverage
                </span>
              </div>

              <div className="space-y-4">
                {data.skillGapRows.map((row) => (
                  <div
                    key={row.skill}
                    className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-3.5"
                  >
                    <div className="md:col-span-4 flex items-center justify-between md:justify-start gap-2">
                      <span className="text-sm font-medium">{row.skill}</span>
                      <Badge
                        variant={
                          row.status === "Strong"
                            ? "success"
                            : row.status === "Good"
                            ? "indigo"
                            : "warning"
                        }
                      >
                        {row.status}
                      </Badge>
                    </div>
                    <div className="md:col-span-4">
                      <ProgressBar
                        label="Identified Coverage"
                        value={row.current}
                        color={row.status === "Gap" ? "warning" : "primary"}
                        size="sm"
                      />
                    </div>
                    <div className="md:col-span-4">
                      <ProgressBar
                        label="Role Requirement"
                        value={row.required}
                        color="secondary"
                        size="sm"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Experience, Project, Formatting & Recommendations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card padding="lg" className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold">Experience Analysis</h3>
                  <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                    {data.experienceAnalysis}
                  </p>
                </div>
                <div className="border-t border-[#E2E8F0] dark:border-[#1E293B] pt-4">
                  <h3 className="text-sm font-semibold">Project Analysis</h3>
                  <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                    {data.projectAnalysis}
                  </p>
                </div>
              </Card>

              <Card padding="lg" className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold">Resume Formatting Feedback</h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {data.formattingFeedback.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </div>
                <div className="border-t border-[#E2E8F0] dark:border-[#1E293B] pt-4">
                  <h3 className="text-sm font-semibold text-[#5546E8] dark:text-[#A5B4FC]">
                    AI-Generated Improvement Recommendations
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#172033] dark:text-[#E2E8F0]">
                    {data.recommendations.map((rec) => (
                      <li key={rec}>• {rec}</li>
                    ))}
                  </ul>
                </div>
              </Card>
            </div>
          </div>
        )
      )}
    </div>
  );
}
