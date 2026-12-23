import React from "react";
import { AlertTriangle, Inbox } from "lucide-react";
import { Button } from "./Button";

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-[#E2E8F0]/70 dark:bg-[#1E293B] ${className}`}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC]/60 dark:bg-[#0B0F19]/40 px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#64748B]">
        {icon || <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#172033] dark:text-[#F8FAFC]">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-xs text-[#64748B] dark:text-[#94A3B8]">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button size="sm" className="mt-4" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description = "We could not load this section. Please try again.",
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/5 px-6 py-10 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EF4444]/10 text-[#EF4444]">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#172033] dark:text-[#F8FAFC]">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-xs text-[#64748B] dark:text-[#94A3B8]">
        {description}
      </p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
