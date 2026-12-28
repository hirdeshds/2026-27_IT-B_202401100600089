"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Mic,
  FileSearch,
  Clock,
  Flame,
  TrendingUp,
  CheckCircle2,
  ArrowUpRight,
  Code2,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { AreaLineChart } from "@/components/ui/Charts";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { apiRequest, getAuthToken } from "@/lib/api";

interface OverviewResponse {
  kpis: {
    total_interviews: number;
    average_score: number;
    practice_time_hours: number;
    streak_days: number;
  };
  performance_breakdown: {
    overall: number;
    technical: number;
    communication: number;
    answer_quality: number;
  };
  trend: { label: string; score: number; communication: number }[];
  recent_interviews: {
    id: string;
    title: string;
    category: string;
    role: string;
    date: string;
    score: number;
    status: string;
  }[];
}

export default function DashboardOverviewPage() {
  const router = useRouter();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!getAuthToken()) {
      router.replace("/login");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<OverviewResponse>("/api/dashboard/overview");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load overview.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (!getAuthToken()) {
      router.replace("/login");
      return;
    }
    let active = true;
    apiRequest<OverviewResponse>("/api/dashboard/overview")
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load overview.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const chartData = (data?.trend || []).map((d) => ({
    label: d.label,
    value: d.score,
    secondaryValue: d.communication,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            Good morning! Ready to improve your interview skills?
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your mock interview scores, communication pacing, and resume readiness.
          </p>
        </div>
        <Link href="/dashboard/interviews">
          <Button size="sm" leftIcon={<Mic className="h-3.5 w-3.5" />}>
            New Mock Interview
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load dashboard metrics"
          description={error}
          onRetry={loadOverview}
        />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Interviews Completed
                </span>
                <CheckCircle2 className="h-4 w-4 text-primary-text" />
              </div>
              <div className="mt-2.5 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-semibold tabular-nums">
                  {data.kpis.total_interviews}
                </span>
              </div>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Average Score</span>
                <TrendingUp className="h-4 w-4 text-success" />
              </div>
              <div className="mt-2.5 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-semibold tabular-nums">
                  {data.kpis.average_score}%
                </span>
              </div>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Practice Time</span>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="mt-2.5 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-semibold tabular-nums">
                  {data.kpis.practice_time_hours} hrs
                </span>
              </div>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Improvement Streak
                </span>
                <Flame className="h-4 w-4 text-warning" />
              </div>
              <div className="mt-2.5 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-semibold tabular-nums">
                  {data.kpis.streak_days} days
                </span>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card padding="lg" className="lg:col-span-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                <div>
                  <h2 className="text-base font-semibold">Performance Overview</h2>
                  <p className="text-xs text-muted-foreground">
                    Recent score trend across overall performance &amp; communication
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-primary-text" /> Overall
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-muted-foreground" /> Communication
                  </span>
                </div>
              </div>

              {chartData.length > 0 ? (
                <AreaLineChart
                  data={chartData}
                  primaryLabel="Overall"
                  secondaryLabel="Communication"
                  height={210}
                />
              ) : (
                <EmptyState
                  title="No completed interviews yet"
                  description="Complete your first mock interview to see your score trend."
                />
              )}

              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-border pt-5">
                <ProgressBar
                  label="Overall Score"
                  value={data.performance_breakdown.overall}
                  color="primary"
                />
                <ProgressBar
                  label="Technical"
                  value={data.performance_breakdown.technical}
                  color="success"
                />
                <ProgressBar
                  label="Communication"
                  value={data.performance_breakdown.communication}
                  color="secondary"
                />
                <ProgressBar
                  label="Answer Quality"
                  value={data.performance_breakdown.answer_quality}
                  color="primary"
                />
              </div>
            </Card>

            <div className="lg:col-span-4 space-y-4">
              <Card padding="lg">
                <h2 className="text-base font-semibold">Quick Actions</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Jump straight into a practice session
                </p>
                <div className="mt-4 space-y-2.5">
                  <Link
                    href="/dashboard/interviews?type=Technical"
                    className="flex items-center justify-between rounded-xl border border-border p-3.5 hover:border-primary hover:bg-surface-muted/60 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary-text">
                        <Code2 className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Start Technical Interview</p>
                        <p className="text-xs text-muted-foreground">System design &amp; coding</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary-text" />
                  </Link>

                  <Link
                    href="/dashboard/interviews?type=HR"
                    className="flex items-center justify-between rounded-xl border border-border p-3.5 hover:border-primary hover:bg-surface-muted/60 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-muted text-foreground">
                        <Users className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Start HR Interview</p>
                        <p className="text-xs text-muted-foreground">STAR behavioral round</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary-text" />
                  </Link>

                  <Link
                    href="/dashboard/resume"
                    className="flex items-center justify-between rounded-xl border border-border p-3.5 hover:border-primary hover:bg-surface-muted/60 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary-text">
                        <FileSearch className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Analyze Resume</p>
                        <p className="text-xs text-muted-foreground">ATS &amp; skill gap check</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary-text" />
                  </Link>
                </div>
              </Card>
            </div>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-base font-semibold">Recent Interviews</h2>
                <p className="text-xs text-muted-foreground">
                  Your latest completed practice sessions
                </p>
              </div>
              <Link href="/dashboard/history" className="text-xs font-medium text-primary-text hover:underline">
                View all
              </Link>
            </div>
            {data.recent_interviews.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No interviews recorded yet"
                  description="Start a mock interview to generate your first diagnostic report."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-surface-muted/60 text-xs font-medium text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3">Interview</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Score</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.recent_interviews.map((item) => (
                      <tr key={item.id} className="hover:bg-surface-muted/40 transition-colors">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-foreground">{item.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.category} · {item.role}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                          {item.date}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums font-semibold">
                          {item.score}%
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant="success">{item.status}</Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link href={`/dashboard/interviews/results?id=${item.id}`}>
                            <Button variant="ghost" size="sm">
                              View Report
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
