"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Target } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { AreaLineChart, GroupedBarChart } from "@/components/ui/Charts";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { apiRequest, getAuthToken } from "@/lib/api";

interface AnalyticsResponse {
  period: string;
  series: {
    label: string;
    score: number;
    technical: number;
    behavioral: number;
    communication: number;
  }[];
  technical_avg: number;
  behavioral_avg: number;
  strongest_topics: { topic: string; score: number; sessions: number }[];
  topics_to_improve: { topic: string; score: number; sessions: number }[];
}

export default function PerformanceAnalyticsPage() {
  const router = useRouter();
  const [period, setPeriod] = useState<"weekly" | "monthly">("weekly");
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(
    async (p: "weekly" | "monthly") => {
      if (!getAuthToken()) {
        router.replace("/login");
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<AnalyticsResponse>(`/api/analytics?period=${p}`);
        setData(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load analytics.");
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    if (!getAuthToken()) {
      router.replace("/login");
      return;
    }
    let active = true;
    apiRequest<AnalyticsResponse>(`/api/analytics?period=${period}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period, router]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight">
            Performance Analytics
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track score progression, technical vs. behavioral balance, and topic strengths.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setPeriod("weekly")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              period === "weekly"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Weekly
          </button>
          <button
            type="button"
            onClick={() => setPeriod("monthly")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              period === "monthly"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Monthly
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load analytics"
          description={error}
          onRetry={() => loadAnalytics(period)}
        />
      ) : data && data.series.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card padding="md">
              <span className="text-xs text-muted-foreground">Technical Avg</span>
              <div className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                {data.technical_avg}%
              </div>
            </Card>
            <Card padding="md">
              <span className="text-xs text-muted-foreground">Behavioral Avg</span>
              <div className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                {data.behavioral_avg}%
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card padding="lg">
              <h2 className="text-base font-semibold mb-4">
                Interview Score &amp; Communication Trends
              </h2>
              <AreaLineChart
                data={data.series.map((d) => ({
                  label: d.label,
                  value: d.score,
                  secondaryValue: d.communication,
                }))}
                primaryLabel="Overall Score"
                secondaryLabel="Communication"
              />
            </Card>

            <Card padding="lg">
              <h2 className="text-base font-semibold mb-4">
                Technical vs. Behavioral Performance
              </h2>
              <GroupedBarChart data={data.series} />
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card padding="lg" className="space-y-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary-text" />
                <h2 className="text-sm font-semibold">Strongest Topics</h2>
              </div>
              <div className="space-y-3.5">
                {data.strongest_topics.map((t) => (
                  <ProgressBar
                    key={t.topic}
                    label={`${t.topic} (${t.sessions} Qs)`}
                    value={t.score}
                    color="success"
                    size="sm"
                  />
                ))}
              </div>
            </Card>

            <Card padding="lg" className="space-y-4">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-warning" />
                <h2 className="text-sm font-semibold">Topics Requiring Improvement</h2>
              </div>
              <div className="space-y-3.5">
                {data.topics_to_improve.map((t) => (
                  <ProgressBar
                    key={t.topic}
                    label={`${t.topic} (${t.sessions} Qs)`}
                    value={t.score}
                    color="warning"
                    size="sm"
                  />
                ))}
              </div>
            </Card>
          </div>
        </>
      ) : (
        <EmptyState
          title="No analytics data yet"
          description="Complete at least one mock interview to see score trends and topic breakdowns."
        />
      )}
    </div>
  );
}
