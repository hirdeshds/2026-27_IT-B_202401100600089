import React from "react";

type BadgeVariant = "neutral" | "indigo" | "blue" | "success" | "warning" | "error" | "demo";

const badgeStyles: Record<BadgeVariant, string> = {
  neutral:
    "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:border-[#334155]",
  indigo:
    "bg-[#5546E8]/10 text-[#5546E8] border-[#5546E8]/20 dark:bg-[#6355F5]/15 dark:text-[#A5B4FC] dark:border-[#6355F5]/30",
  blue:
    "bg-[#4385F5]/10 text-[#2563EB] border-[#4385F5]/20 dark:bg-[#4385F5]/15 dark:text-[#93C5FD] dark:border-[#4385F5]/30",
  success:
    "bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/20 dark:bg-[#22C55E]/15 dark:text-[#86EFAC] dark:border-[#22C55E]/30",
  warning:
    "bg-[#F59E0B]/10 text-[#B45309] border-[#F59E0B]/20 dark:bg-[#FBBF24]/15 dark:text-[#FDE68A] dark:border-[#FBBF24]/30",
  error:
    "bg-[#EF4444]/10 text-[#DC2626] border-[#EF4444]/20 dark:bg-[#F87171]/15 dark:text-[#FCA5A5] dark:border-[#F87171]/30",
  demo:
    "bg-[#F8FAFC] text-[#64748B] border-[#CBD5E1] border-dashed dark:bg-[#0B0F19] dark:text-[#94A3B8] dark:border-[#334155]",
};

export function Badge({
  variant = "neutral",
  className = "",
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${badgeStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
