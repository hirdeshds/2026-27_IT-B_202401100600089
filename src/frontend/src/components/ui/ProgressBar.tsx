import React from "react";

interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showValue?: boolean;
  color?: "primary" | "secondary" | "success" | "warning" | "error";
  size?: "sm" | "md";
}

const colorMap = {
  primary: "bg-[#5546E8]",
  secondary: "bg-[#4385F5]",
  success: "bg-[#16A34A]",
  warning: "bg-[#F59E0B]",
  error: "bg-[#EF4444]",
};

export function ProgressBar({
  value,
  max = 100,
  label,
  showValue = true,
  color = "primary",
  size = "md",
}: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, Math.round((value / max) * 100)));

  return (
    <div className="w-full">
      {(label || showValue) && (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          {label && (
            <span className="font-medium text-[#172033] dark:text-[#E2E8F0]">{label}</span>
          )}
          {showValue && (
            <span className="tabular-nums font-medium text-[#64748B] dark:text-[#94A3B8]">
              {pct}%
            </span>
          )}
        </div>
      )}
      <div
        className={`w-full overflow-hidden rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] ${
          size === "sm" ? "h-1.5" : "h-2"
        }`}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${colorMap[color]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
