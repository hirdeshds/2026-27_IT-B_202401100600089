"use client";

import React from "react";
import Link from "next/link";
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
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { AreaLineChart } from "@/components/ui/Charts";
import {
  DEMO_KPIS,
  DEMO_PERFORMANCE_BREAKDOWN,
  DEMO_INTERVIEWS,
  DEMO_RECOMMENDATIONS,
  WEEKLY_TREND_DATA,
} from "@/lib/demo-data";

export default function DashboardOverviewPage() {
  const chartData = WEEKLY_TREND_DATA.map((d) => ({
    label: d.label,
    value: d.score,
    secondaryValue: d.communication,
  }));

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#172033] dark:text-[#F8FAFC]">
              Good morning! Ready to improve your interview skills?
            </h1>
          </div>
          <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
            Track your mock interview scores, communication pacing, and resume readiness.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="demo">Demo Data</Badge>
          <Link href="/dashboard/interviews">
            <Button size="sm" leftIcon={<Mic className="h-3.5 w-3.5" />}>
              New Mock Interview
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              Interviews Completed
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#5546E8]" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums">
              {DEMO_KPIS.totalInterviews}
            </span>
            <span className="text-xs font-medium text-[#16A34A]">+3 this week</span>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              Average Score
            </span>
            <TrendingUp className="h-4 w-4 text-[#16A34A]" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums">
              {DEMO_KPIS.averageScore}%
            </span>
            <span className="text-xs font-medium text-[#16A34A]">+6% vs last mo</span>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              Practice Time
            </span>
            <Clock className="h-4 w-4 text-[#4385F5]" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums">
              {DEMO_KPIS.practiceTimeHours} hrs
            </span>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Last 30 days</span>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              Improvement Streak
            </span>
            <Flame className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums">
              {DEMO_KPIS.streakDays} days
            </span>
            <span className="text-xs font-medium text-[#F59E0B]">Active</span>
          </div>
        </Card>
      </div>

      {/* Performance Overview + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold">Performance Overview</h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                7-day score trend across overall performance &amp; communication
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#5546E8]" /> Overall
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#4385F5]" /> Communication
              </span>
            </div>
          </div>

          <AreaLineChart
            data={chartData}
            primaryLabel="Overall"
            secondaryLabel="Communication"
            height={210}
          />

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-5">
            <ProgressBar
              label="Overall Score"
              value={DEMO_PERFORMANCE_BREAKDOWN.overall}
              color="primary"
            />
            <ProgressBar
              label="Technical"
              value={DEMO_PERFORMANCE_BREAKDOWN.technical}
              color="success"
            />
            <ProgressBar
              label="Communication"
              value={DEMO_PERFORMANCE_BREAKDOWN.communication}
              color="secondary"
            />
            <ProgressBar
              label="Answer Quality"
              value={DEMO_PERFORMANCE_BREAKDOWN.answerQuality}
              color="primary"
            />
          </div>
        </Card>

        {/* Quick Actions */}
        <div className="lg:col-span-4 space-y-4">
          <Card padding="lg">
            <h2 className="text-base font-semibold">Quick Actions</h2>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
              Jump straight into a practice session
            </p>
            <div className="mt-4 space-y-2.5">
              <Link
                href="/dashboard/interviews?type=Technical"
                className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] p-3.5 hover:border-[#5546E8] dark:hover:border-[#6355F5] hover:bg-[#F8FAFC] dark:hover:bg-[#1A2234] transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#5546E8]/10 text-[#5546E8]">
                    <Code2 className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Start Technical Interview</p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      System design &amp; coding
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-[#94A3B8] group-hover:text-[#5546E8]" />
              </Link>

              <Link
                href="/dashboard/interviews?type=HR"
                className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] p-3.5 hover:border-[#4385F5] hover:bg-[#F8FAFC] dark:hover:bg-[#1A2234] transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#4385F5]/10 text-[#4385F5]">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Start HR Interview</p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      STAR behavioral round
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-[#94A3B8] group-hover:text-[#4385F5]" />
              </Link>

              <Link
                href="/dashboard/resume"
                className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] p-3.5 hover:border-[#16A34A] hover:bg-[#F8FAFC] dark:hover:bg-[#1A2234] transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#16A34A]/10 text-[#16A34A]">
                    <FileSearch className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Analyze Resume</p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      ATS &amp; skill gap check
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-[#94A3B8] group-hover:text-[#16A34A]" />
              </Link>
            </div>
          </Card>
        </div>
      </div>

      {/* Recent Interviews & Recommended For You */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="none" className="lg:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E293B] px-5 py-4">
            <div>
              <h2 className="text-base font-semibold">Recent Interviews</h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Your latest completed practice sessions
              </p>
            </div>
            <Link
              href="/dashboard/history"
              className="text-xs font-medium text-[#5546E8] hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-3">Interview</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                {DEMO_INTERVIEWS.slice(0, 4).map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#F8FAFC]/80 dark:hover:bg-[#1A2234]/60 transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#172033] dark:text-[#F8FAFC]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {item.category} · {item.role}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums font-semibold">
                      {item.score}%
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="success">{item.status}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link href={`/dashboard/interviews/results/${item.id}`}>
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
        </Card>

        {/* Recommended For You */}
        <Card padding="lg" className="lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#5546E8]" />
              <h2 className="text-base font-semibold">Recommended For You</h2>
            </div>
          </div>

          <div className="space-y-3">
            {DEMO_RECOMMENDATIONS.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-medium">{rec.title}</h3>
                  <Badge variant="indigo">{rec.tag}</Badge>
                </div>
                <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                  {rec.description}
                </p>
                <div className="mt-3">
                  <Link
                    href={rec.href}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#5546E8] hover:underline"
                  >
                    {rec.actionLabel}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
