"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ArrowUpDown, Eye, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
import { ConfirmDialog } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/States";
import { DEMO_INTERVIEWS, type InterviewRecord } from "@/lib/demo-data";
import { useToast } from "@/components/providers/ToastProvider";

const CATEGORY_OPTIONS = [
  { value: "All", label: "All Categories" },
  { value: "Technical", label: "Technical" },
  { value: "HR / Behavioral", label: "HR / Behavioral" },
  { value: "Mixed", label: "Mixed" },
];

export default function InterviewHistoryPage() {
  const { toast } = useToast();
  const [records, setRecords] = useState<InterviewRecord[]>(DEMO_INTERVIEWS);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [sortBy, setSortBy] = useState<"date" | "score">("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const pageSize = 4;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records
      .filter((r) => (category === "All" ? true : r.category === category))
      .filter(
        (r) =>
          !q ||
          r.title.toLowerCase().includes(q) ||
          r.role.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === "score") {
          return sortDir === "desc" ? b.score - a.score : a.score - b.score;
        }
        return sortDir === "desc"
          ? b.id.localeCompare(a.id)
          : a.id.localeCompare(b.id);
      });
  }, [records, search, category, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (col: "date" | "score") => {
    if (sortBy === col) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(col);
      setSortDir("desc");
    }
  };

  const handleDelete = () => {
    if (!deleteId) return;
    setRecords((prev) => prev.filter((r) => r.id !== deleteId));
    toast({ title: "Session deleted", description: "Removed from history.", type: "info" });
    setDeleteId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Interview History
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
            Search, filter, and revisit any previous mock interview report.
          </p>
        </div>
        <Badge variant="demo">Demo Records</Badge>
      </div>

      {/* Filters */}
      <Card padding="md">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-7 relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by title, role, or category..."
              className="h-10 w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19] pl-9 pr-3 text-sm focus:border-[#5546E8] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-3">
            <Dropdown
              value={category}
              onChange={(val) => {
                setCategory(val);
                setPage(1);
              }}
              options={CATEGORY_OPTIONS}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button
              variant="outline"
              size="md"
              className="w-full"
              onClick={() => toggleSort("score")}
              leftIcon={<ArrowUpDown className="h-3.5 w-3.5" />}
            >
              Score ({sortDir === "desc" ? "↓" : "↑"})
            </Button>
          </div>
        </div>
      </Card>

      {/* Table */}
      {paged.length === 0 ? (
        <EmptyState
          title="No matching interviews"
          description="Try clearing your search filter or start a new mock interview."
          actionLabel="Reset filters"
          onAction={() => {
            setSearch("");
            setCategory("All");
          }}
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-3.5">Interview Title</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleSort("date")}
                      className="inline-flex items-center gap-1 hover:text-[#172033] dark:hover:text-white cursor-pointer"
                    >
                      Date <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">Duration</th>
                  <th className="px-4 py-3.5">Score</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                {paged.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#F8FAFC]/80 dark:hover:bg-[#1A2234]/60 transition-colors"
                  >
                    <td className="px-5 py-4">
                      <p className="font-medium text-[#172033] dark:text-[#F8FAFC]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {item.role}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <Badge
                        variant={
                          item.category === "Technical"
                            ? "indigo"
                            : item.category === "HR / Behavioral"
                            ? "blue"
                            : "neutral"
                        }
                      >
                        {item.category}
                      </Badge>
                    </td>
                    <td className="px-4 py-4 text-xs text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="px-4 py-4 text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                      {item.duration}
                    </td>
                    <td className="px-4 py-4 tabular-nums font-semibold">
                      <span
                        className={
                          item.score >= 85
                            ? "text-[#16A34A]"
                            : item.score >= 75
                            ? "text-[#5546E8] dark:text-[#A5B4FC]"
                            : "text-[#F59E0B]"
                        }
                      >
                        {item.score}%
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link href={`/dashboard/interviews/results/${item.id}`}>
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                          >
                            Report
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label="Delete interview"
                          onClick={() => setDeleteId(item.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[#EF4444]" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-[#E2E8F0] dark:border-[#1E293B] px-5 py-3 text-xs text-[#64748B]">
            <span>
              Page {page} of {totalPages} ({filtered.length} sessions)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
              >
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete interview session?"
        description="This will remove the session and its feedback report from your history."
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
