"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, ArrowUpDown, Eye, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
import { ConfirmDialog } from "@/components/ui/Modal";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/providers/ToastProvider";
import { apiRequest, getAuthToken } from "@/lib/api";

const CATEGORY_OPTIONS = [
  { value: "All", label: "All Categories" },
  { value: "Technical", label: "Technical" },
  { value: "HR / Behavioral", label: "HR / Behavioral" },
  { value: "Mixed", label: "Mixed" },
];

interface HistoryItem {
  id: string;
  title: string;
  category: string;
  role: string;
  date: string;
  duration: string;
  score: number;
  status: string;
}

export default function InterviewHistoryPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [sortBy, setSortBy] = useState<"date" | "score">("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const pageSize = 8;

  const fetchHistory = useCallback(async () => {
    if (!getAuthToken()) {
      router.replace("/login");
      return;
    }
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      search,
      category,
      sort_by: sortBy,
      sort_dir: sortDir,
      page: String(page),
      page_size: String(pageSize),
    });
    try {
      const res = await apiRequest<{ total: number; items: HistoryItem[] }>(
        `/api/interviews?${params.toString()}`
      );
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load history.");
    } finally {
      setLoading(false);
    }
  }, [search, category, sortBy, sortDir, page, router]);

  useEffect(() => {
    if (!getAuthToken()) {
      router.replace("/login");
      return;
    }
    let active = true;
    const params = new URLSearchParams({
      search,
      category,
      sort_by: sortBy,
      sort_dir: sortDir,
      page: String(page),
      page_size: String(pageSize),
    });
    apiRequest<{ total: number; items: HistoryItem[] }>(
      `/api/interviews?${params.toString()}`
    )
      .then((res) => {
        if (active) {
          setItems(res.items);
          setTotal(res.total);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load history.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, category, sortBy, sortDir, page, router]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const toggleSort = (col: "date" | "score") => {
    if (sortBy === col) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(col);
      setSortDir("desc");
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await apiRequest(`/api/interviews/${deleteId}`, { method: "DELETE" });
      toast({ title: "Session deleted", description: "Removed from history.", type: "info" });
      setDeleteId(null);
      fetchHistory();
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Unable to delete session.",
        type: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight">
          Interview History
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Search, filter, and revisit any previous mock interview report.
        </p>
      </div>

      <Card padding="md">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-7 relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by title or role..."
              className="h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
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

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : error ? (
        <ErrorState
          title="Could not load interview history"
          description={error}
          onRetry={fetchHistory}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No interviews found"
          description="Start a new mock interview or clear your search filters."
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
              <thead className="border-b border-border bg-surface-muted/60 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5">Interview Title</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleSort("date")}
                      className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                    >
                      Date <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">Duration</th>
                  <th className="px-4 py-3.5">Score</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-muted/40 transition-colors">
                    <td className="px-5 py-4">
                      <p className="font-medium text-foreground">{item.title}</p>
                      <p className="text-xs text-muted-foreground">{item.role}</p>
                    </td>
                    <td className="px-4 py-4">
                      <Badge variant="indigo">{item.category}</Badge>
                    </td>
                    <td className="px-4 py-4 text-xs text-muted-foreground whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="px-4 py-4 text-xs font-mono tabular-nums text-muted-foreground">
                      {item.duration}
                    </td>
                    <td className="px-4 py-4 font-mono tabular-nums font-semibold">
                      {item.score}%
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link href={`/dashboard/interviews/results?id=${item.id}`}>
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
                          <Trash2 className="h-3.5 w-3.5 text-error" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
            <span>
              Page {page} of {totalPages} ({total} sessions)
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
        description="This will permanently remove this interview session from your history."
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
