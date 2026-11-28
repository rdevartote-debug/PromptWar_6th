"use client";

import type { AqiTierTheme } from "@/lib/types";

interface RoutineSummaryCardProps {
  locationName: string;
  aqi: number;
  executiveSummary: string;
  theme: AqiTierTheme;
}

/**
 * Displays the executive summary card with AQI tier accent bar and status pill.
 */
export function RoutineSummaryCard({
  locationName,
  aqi,
  executiveSummary,
  theme,
}: RoutineSummaryCardProps) {
  return (
    <div
      className="rounded-2xl border border-slate-200/80 bg-white p-5 border-l-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-colors duration-300"
      style={{ borderLeftColor: theme.accentHex }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Today&apos;s Plan at a Glance · {locationName}
        </span>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors duration-300 ${theme.pillBgClass} ${theme.pillTextClass} ${theme.pillBorderClass}`}
        >
          AQI {aqi} · {theme.label}
        </span>
      </div>
      <p className="text-sm font-medium text-slate-900 leading-relaxed">
        {executiveSummary}
      </p>
    </div>
  );
}
