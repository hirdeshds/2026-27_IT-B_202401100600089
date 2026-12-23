"use client";

import React, { useState } from "react";

export interface TrendPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

interface AreaLineChartProps {
  data: TrendPoint[];
  primaryLabel?: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  height?: number;
  minY?: number;
  maxY?: number;
}

export function AreaLineChart({
  data,
  primaryLabel = "Score",
  secondaryLabel,
  primaryColor = "#5546E8",
  secondaryColor = "#4385F5",
  height = 220,
  minY = 50,
  maxY = 100,
}: AreaLineChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const width = 640;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (i: number) =>
    data.length <= 1 ? padLeft + plotW / 2 : padLeft + (i / (data.length - 1)) * plotW;

  const getY = (val: number) => {
    const ratio = (val - minY) / (maxY - minY);
    return padTop + plotH - Math.min(1, Math.max(0, ratio)) * plotH;
  };

  const primaryPoints = data.map((d, i) => `${getX(i)},${getY(d.value)}`).join(" ");
  const areaPath =
    data.length > 0
      ? `M ${getX(0)},${padTop + plotH} L ${data
          .map((d, i) => `${getX(i)},${getY(d.value)}`)
          .join(" L ")} L ${getX(data.length - 1)},${padTop + plotH} Z`
      : "";

  const hasSecondary = Boolean(secondaryLabel && data.some((d) => d.secondaryValue !== undefined));
  const secondaryPoints = hasSecondary
    ? data.map((d, i) => `${getX(i)},${getY(d.secondaryValue ?? d.value)}`).join(" ")
    : "";

  const yTicks = [minY, Math.round((minY + maxY) / 2), maxY];

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Performance trend chart"
      >
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primaryColor} stopOpacity="0.16" />
            <stop offset="100%" stopColor={primaryColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeDasharray="3 3"
                className="text-[#E2E8F0] dark:text-[#1E293B]"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#64748B] dark:fill-[#94A3B8] text-[10px] tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#areaGrad)" />}

        {hasSecondary && (
          <polyline
            fill="none"
            stroke={secondaryColor}
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={secondaryPoints}
          />
        )}

        <polyline
          fill="none"
          stroke={primaryColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={primaryPoints}
        />

        {data.map((d, i) => {
          const x = getX(i);
          const y = getY(d.value);
          const isHovered = hoverIdx === i;
          return (
            <g
              key={`${d.label}-${i}`}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={x - 20}
                y={padTop}
                width={40}
                height={plotH}
                fill="transparent"
              />
              {isHovered && (
                <line
                  x1={x}
                  y1={padTop}
                  x2={x}
                  y2={padTop + plotH}
                  stroke={primaryColor}
                  strokeOpacity="0.35"
                  strokeWidth="1"
                />
              )}
              <circle
                cx={x}
                cy={y}
                r={isHovered ? 5 : 3.5}
                fill={primaryColor}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              {hasSecondary && d.secondaryValue !== undefined && (
                <circle
                  cx={x}
                  cy={getY(d.secondaryValue)}
                  r={isHovered ? 4.5 : 3}
                  fill={secondaryColor}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              )}
              <text
                x={x}
                y={height - 6}
                textAnchor="middle"
                className="fill-[#64748B] dark:fill-[#94A3B8] text-[10px]"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && data[hoverIdx] && (
        <div className="pointer-events-none absolute top-2 right-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19] px-3 py-1.5 shadow-sm text-xs">
          <div className="font-semibold text-[#172033] dark:text-[#F8FAFC]">
            {data[hoverIdx].label}
          </div>
          <div className="flex items-center gap-2 text-[#64748B] dark:text-[#94A3B8]">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: primaryColor }}
            />
            <span>
              {primaryLabel}:{" "}
              <strong className="tabular-nums text-[#172033] dark:text-white">
                {data[hoverIdx].value}%
              </strong>
            </span>
          </div>
          {hasSecondary && data[hoverIdx].secondaryValue !== undefined && (
            <div className="flex items-center gap-2 text-[#64748B] dark:text-[#94A3B8]">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: secondaryColor }}
              />
              <span>
                {secondaryLabel}:{" "}
                <strong className="tabular-nums text-[#172033] dark:text-white">
                  {data[hoverIdx].secondaryValue}%
                </strong>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function GroupedBarChart({
  data,
  height = 200,
}: {
  data: { label: string; technical: number; behavioral: number }[];
  height?: number;
}) {
  const width = 560;
  const padLeft = 32;
  const padBottom = 26;
  const padTop = 14;
  const plotW = width - padLeft - 16;
  const plotH = height - padTop - padBottom;
  const groupW = plotW / Math.max(1, data.length);
  const barW = Math.min(18, groupW * 0.28);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto"
      role="img"
      aria-label="Technical vs Behavioral performance"
    >
      {[50, 75, 100].map((tick) => {
        const y = padTop + plotH - ((tick - 40) / 60) * plotH;
        return (
          <g key={tick}>
            <line
              x1={padLeft}
              y1={y}
              x2={width - 16}
              y2={y}
              stroke="currentColor"
              strokeDasharray="3 3"
              className="text-[#E2E8F0] dark:text-[#1E293B]"
            />
            <text
              x={padLeft - 6}
              y={y + 3}
              textAnchor="end"
              className="fill-[#64748B] dark:fill-[#94A3B8] text-[10px] tabular-nums"
            >
              {tick}
            </text>
          </g>
        );
      })}
      {data.map((d, i) => {
        const cx = padLeft + i * groupW + groupW / 2;
        const h1 = Math.max(4, ((d.technical - 40) / 60) * plotH);
        const h2 = Math.max(4, ((d.behavioral - 40) / 60) * plotH);
        return (
          <g key={`${d.label}-${i}`}>
            <rect
              x={cx - barW - 2}
              y={padTop + plotH - h1}
              width={barW}
              height={h1}
              rx={4}
              fill="#5546E8"
            />
            <rect
              x={cx + 2}
              y={padTop + plotH - h2}
              width={barW}
              height={h2}
              rx={4}
              fill="#4385F5"
            />
            <text
              x={cx}
              y={height - 6}
              textAnchor="middle"
              className="fill-[#64748B] dark:fill-[#94A3B8] text-[10px]"
            >
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
