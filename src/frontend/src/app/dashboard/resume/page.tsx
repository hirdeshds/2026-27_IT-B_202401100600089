"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
import { EmptyState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/providers/ToastProvider";
import { apiRequest, getAuthToken } from "@/lib/api";
import type { ResumeAnalysisResult } from "@/lib/types";

const ROLE_OPTIONS = [
  { value: "Software Engineer", label: "Software Engineer" },
  { value: "Backend Developer", label: "Backend Developer" },
  { value: "AI Engineer", label: "AI Engineer" },
  { value: "Data Analyst", label: "Data Analyst" },
];

export default function ResumeAnalyzerPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [targetRole, setTargetRole] = useState("Backend Developer");
  const [jobDesc, setJobDesc] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [result, setResult] = useState<ResumeAnalysisResult | null>(null);

  useEffect(() => {
    if (!getAuthToken()) {
      router.replace("/login");
      return;
    }
    let active = true;
    apiRequest<ResumeAnalysisResult | null>("/api/resume/latest")
      .then((res) => {
        if (active && res) {
          setResult(res);
          setTargetRole(res.target_role || "Backend Developer");
          setJobDesc(res.job_description || "");
          setResumeText(res.resume_text || "");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingInitial(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setSelectedFile(file);
    toast({
      title: "Resume selected",
      description: `${file.name} ready for analysis.`,
      type: "info",
    });
  };

  const handleAnalyze = async () => {
    if (!selectedFile && !resumeText.trim()) {
      toast({
        title: "Upload or paste a resume first",
        type: "warning",
      });
      return;
    }
    if (!jobDesc.trim()) {
      toast({
        title: "Job description required",
        description: "Paste a target job description to run ATS matching.",
        type: "warning",
      });
      return;
    }

    setAnalyzing(true);
    try {
      const form = new FormData();
      form.append("target_role", targetRole);
      form.append("job_description", jobDesc);
      if (selectedFile) {
        form.append("file", selectedFile);
      } else {
        form.append("resume_text_fallback", resumeText);
      }

      const data = await apiRequest<ResumeAnalysisResult>("/api/resume/analyze", {
        method: "POST",
        body: form,
      });
      setResult(data);
      setResumeText(data.resume_text || resumeText);
      toast({
        title: "Analysis complete",
        description: "ATS score and Skill Gap Analysis updated.",
        type: "success",
      });
    } catch (err) {
      toast({
        title: "Analysis failed",
        description: err instanceof Error ? err.message : "Could not analyze resume.",
        type: "error",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight">
          ATS Resume Analyzer
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Evaluate ATS compatibility, keyword match, and skill gaps against your target role.
        </p>
      </div>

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
              dragOver ? "border-primary bg-primary-soft/50" : "border-border-strong hover:border-primary"
            }`}
          >
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary-text">
              <Upload className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium">
              Drop your resume here, or <span className="text-primary-text">browse</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">PDF or DOCX up to 5 MB</p>
          </label>

          {selectedFile && (
            <div className="flex items-center justify-between rounded-lg border border-border bg-surface-muted/50 px-3.5 py-2.5 text-xs">
              <span className="inline-flex items-center gap-2 font-medium truncate">
                <FileText className="h-4 w-4 text-primary-text shrink-0" />
                <span className="truncate">{selectedFile.name}</span>
              </span>
              <Badge variant="success">Selected</Badge>
            </div>
          )}

          <Dropdown
            label="Target Job Role"
            value={targetRole}
            onChange={setTargetRole}
            options={ROLE_OPTIONS}
          />

          <div>
            <label className="mb-1.5 block text-xs font-medium">Job Description</label>
            <textarea
              rows={4}
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              placeholder="Paste the target job description..."
              className="w-full rounded-lg border border-border bg-surface p-3 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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

        <Card padding="lg" className="lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Resume Text</h2>
            <span className="text-xs text-muted-foreground">
              Extracted or pasted resume content
            </span>
          </div>
          <textarea
            rows={16}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Upload a PDF/DOCX on the left or paste your resume text here..."
            className="flex-1 rounded-xl border border-border bg-surface-muted/40 p-4 font-mono text-xs text-foreground whitespace-pre-wrap leading-relaxed focus:border-primary focus:outline-none"
          />
        </Card>
      </div>

      {loadingInitial || analyzing ? (
        <Card padding="lg" className="space-y-4">
          <Skeleton className="h-6 w-48" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        </Card>
      ) : result ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card padding="lg" className="lg:col-span-4 flex items-center justify-around gap-4">
              <CircularScore
                score={result.ats_score}
                size={116}
                label="ATS Compatibility"
                sublabel="Estimated"
              />
              <CircularScore
                score={result.skills_match_percent}
                size={116}
                label="Skills Match"
                sublabel={result.target_role}
              />
            </Card>

            <Card padding="lg" className="lg:col-span-8 space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Identified Technical Skills ({result.identified_skills.length})
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {result.identified_skills.map((skill) => (
                    <Badge key={skill} variant="success">
                      <CheckCircle2 className="h-3 w-3" />
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Missing Required Skills ({result.missing_skills.length})
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {result.missing_skills.map((skill) => (
                    <Badge key={skill} variant="warning">
                      <AlertTriangle className="h-3 w-3" />
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            </Card>
          </div>

          <Card padding="lg">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BarChart2 className="h-4 w-4 text-primary-text" />
                <h2 className="text-base font-semibold">Your Skill Gap Analysis</h2>
              </div>
            </div>

            <div className="space-y-4">
              {result.skill_gap_rows.map((row) => (
                <div
                  key={row.skill}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center rounded-xl border border-border bg-surface-muted/40 p-3.5"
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card padding="lg" className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold">Experience Analysis</h3>
                <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                  {result.experience_analysis}
                </p>
              </div>
              <div className="border-t border-border pt-4">
                <h3 className="text-sm font-semibold">Project Analysis</h3>
                <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                  {result.project_analysis}
                </p>
              </div>
            </Card>

            <Card padding="lg" className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold">Resume Formatting Feedback</h3>
                <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                  {result.formatting_feedback.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-border pt-4">
                <h3 className="text-sm font-semibold text-primary-text">
                  AI-Generated Improvement Recommendations
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-foreground">
                  {result.recommendations.map((rec) => (
                    <li key={rec}>• {rec}</li>
                  ))}
                </ul>
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <EmptyState
          title="No resume analyzed yet"
          description="Upload a PDF/DOCX resume and paste a job description to generate your ATS report."
        />
      )}
    </div>
  );
}
