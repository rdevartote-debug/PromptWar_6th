"use client";

import { ThermometerSnowflake } from "lucide-react";
import type { WinterSmogDiagnostic } from "@/lib/types";

interface WinterSmogDiagnosticStripProps {
  diagnostic: WinterSmogDiagnostic;
}

const SEVERITY_BADGE_CLASS: Record<string, string> = {
  critical: "bg-rose-50 text-rose-800 border border-rose-200",
  high: "bg-amber-50 text-amber-900 border border-amber-200",
  moderate: "bg-slate-100 text-slate-700 border border-slate-200",
  low: "bg-emerald-50 text-emerald-800 border border-emerald-200",
};

/**
 * Displays live winter-smog diagnostic signals (thermal inversion lock-in,
 * cold-start commute peak, and stagnant air window) beneath the 24h chart.
 */
export function WinterSmogDiagnosticStrip({
  diagnostic,
}: WinterSmogDiagnosticStripProps) {
  return (
    <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5">
          <ThermometerSnowflake className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-800">
            Why Today&apos;s Smog Is Trapped
          </span>
        </div>
        <span className="text-[11px] font-medium text-slate-600">
          {diagnostic.headline}
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        {diagnostic.signals.map((sig) => (
          <div
            key={sig.id}
            className="rounded-lg border border-slate-200/80 bg-white px-3 py-2.5"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-semibold text-slate-800">
                {sig.label}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  SEVERITY_BADGE_CLASS[sig.severity] ?? SEVERITY_BADGE_CLASS.moderate
                }`}
              >
                {sig.value}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-600 leading-snug">{sig.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
