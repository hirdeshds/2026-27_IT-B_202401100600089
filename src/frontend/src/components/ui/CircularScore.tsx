import React from "react";

interface CircularScoreProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}

export function CircularScore({
  score,
  size = 132,
  strokeWidth = 10,
  label,
  sublabel,
}: CircularScoreProps) {
  const clamped = Math.min(100, Math.max(0, score));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 80 ? "#16A34A" : clamped >= 65 ? "#5546E8" : "#F59E0B";

  return (
    <div className="inline-flex flex-col items-center">
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-[#F1F5F9] dark:text-[#1E293B]"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="tabular-nums text-2xl font-semibold tracking-tight text-[#172033] dark:text-[#F8FAFC]">
            {clamped}
          </span>
          <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
            / 100
          </span>
        </div>
      </div>
      {label && (
        <span className="mt-2 text-xs font-medium text-[#172033] dark:text-[#E2E8F0]">
          {label}
        </span>
      )}
      {sublabel && (
        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{sublabel}</span>
      )}
    </div>
  );
}
