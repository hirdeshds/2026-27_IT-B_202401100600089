"use client";

import React, { useState } from "react";
import { TrendingUp, AlertTriangle, CheckCircle2, Target } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { AreaLineChart, GroupedBarChart } from "@/components/ui/Charts";
import {
  WEEKLY_TREND_DATA,
  MONTHLY_TREND_DATA,
  ANALYTICS_TOPICS,
} from "@/lib/demo-data";

export default function PerformanceAnalyticsPage() {
  const [period, setPeriod] = useState<"weekly" | "monthly">("weekly");
  const series = period === "weekly" ? WEEKLY_TREND_DATA : MONTHLY_TREND_DATA;

  return (
    <div className="space-y-6">
      {/* Header + Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Performance Analytics
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
            Track score progression, technical vs. behavioral balance, and recurring patterns.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Badge variant="demo">Demo Data</Badge>
          <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-1">
            <button
              type="button"
              onClick={() => setPeriod("weekly")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                period === "weekly"
                  ? "bg-[#5546E8] text-white"
                  : "text-[#64748B] hover:text-[#172033] dark:hover:text-white"
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setPeriod("monthly")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                period === "monthly"
                  ? "bg-[#5546E8] text-white"
                  : "text-[#64748B] hover:text-[#172033] dark:hover:text-white"
              }`}
            >
              Monthly
            </button>
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="md">
          <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Overall Progress</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums">+14.2%</span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
              <TrendingUp className="h-3.5 w-3.5" /> Steady upward trend
            </span>
          </div>
        </Card>
        <Card padding="md">
          <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Technical Avg</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums">86%</span>
            <span className="text-xs text-[#64748B]">11 sessions</span>
          </div>
        </Card>
        <Card padding="md">
          <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Behavioral Avg</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums">81%</span>
            <span className="text-xs text-[#64748B]">7 sessions</span>
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold">Interview Score &amp; Communication Trends</h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {period === "weekly" ? "Last 7 days" : "Last 5 weeks"}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#5546E8]" /> Score
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#4385F5]" /> Comm
              </span>
            </div>
          </div>
          <AreaLineChart
            data={series.map((d) => ({
              label: d.label,
              value: d.score,
              secondaryValue: d.communication,
            }))}
            primaryLabel="Overall Score"
            secondaryLabel="Communication"
          />
        </Card>

        <Card padding="lg">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold">Technical vs. Behavioral Performance</h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Side-by-side category scores
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-xs bg-[#5546E8]" /> Technical
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-xs bg-[#4385F5]" /> Behavioral
              </span>
            </div>
          </div>
          <GroupedBarChart data={series} />
        </Card>
      </div>

      {/* Topics & Weaknesses */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
            <h2 className="text-sm font-semibold">Strongest Topics</h2>
          </div>
          <div className="space-y-3.5">
            {ANALYTICS_TOPICS.strongest.map((t) => (
              <ProgressBar
                key={t.topic}
                label={`${t.topic} (${t.sessions} rounds)`}
                value={t.score}
                color="success"
                size="sm"
              />
            ))}
          </div>
        </Card>

        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-[#F59E0B]" />
            <h2 className="text-sm font-semibold">Topics Requiring Improvement</h2>
          </div>
          <div className="space-y-3.5">
            {ANALYTICS_TOPICS.needsImprovement.map((t) => (
              <ProgressBar
                key={t.topic}
                label={`${t.topic} (${t.sessions} rounds)`}
                value={t.score}
                color="warning"
                size="sm"
              />
            ))}
          </div>
        </Card>

        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#EF4444]" />
            <h2 className="text-sm font-semibold">Frequently Repeated Weaknesses</h2>
          </div>
          <div className="space-y-3">
            {ANALYTICS_TOPICS.repeatedWeaknesses.map((w) => (
              <div
                key={w.label}
                className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-3"
              >
                <p className="text-xs font-medium text-[#172033] dark:text-[#E2E8F0]">
                  {w.label}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">{w.frequency}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
