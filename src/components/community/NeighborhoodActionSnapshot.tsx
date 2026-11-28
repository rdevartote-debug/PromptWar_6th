"use client";

import { useState } from "react";
import { Bus, Check, ClipboardCopy, Trees, Wind } from "lucide-react";
import type { AirQualityScenario, CollectiveImpactMetrics } from "@/lib/types";

interface NeighborhoodActionSnapshotProps {
  scenario: AirQualityScenario;
  households: number;
  impact: CollectiveImpactMetrics;
}

/**
 * Displays tangible community-scale equivalents (diesel buses removed,
 * 90-day winter tree offset, estimated block PM2.5 drop) with one-click copy.
 */
export function NeighborhoodActionSnapshot({
  scenario,
  households,
  impact,
}: NeighborhoodActionSnapshotProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);

  async function handleCopySnapshot() {
    const summaryText = [
      `VayuGuard Neighborhood Action Snapshot — ${scenario.locationName} (AQI ${scenario.aqi})`,
      `• ${households.toLocaleString()} participating families`,
      `• ${impact.weeklyTailpipePm25Kg} kg tailpipe PM2.5 & ${impact.weeklyCo2Tons} tons CO₂ cut/week`,
      `• Equivalent to ${impact.equivalentCarsOffRoad.toLocaleString()} cars (${impact.equivalentDieselBusesRemoved} diesel buses) off local roads daily`,
      `• ~${impact.winterTreesOffset.toLocaleString()} trees' worth of 90-day winter carbon offset (~${impact.estimatedNeighborhoodPm25DropPercent}% local PM2.5 drop)`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-900">
          Neighborhood Action Snapshot
        </span>
        <button
          type="button"
          onClick={handleCopySnapshot}
          className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
        >
          {copiedSummary ? (
            <>
              <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
              <span>Copied Summary Card</span>
            </>
          ) : (
            <>
              <ClipboardCopy className="h-3 w-3" aria-hidden="true" />
              <span>Share Impact Card</span>
            </>
          )}
        </button>
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {copiedSummary ? "Neighborhood impact summary card copied to clipboard." : ""}
      </div>
      <div className="grid grid-cols-3 gap-2 text-[11px]">
        <div className="rounded-lg border border-emerald-200/70 bg-white px-2.5 py-2">
          <div className="flex items-center gap-1 font-semibold text-slate-700">
            <Bus className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span className="truncate">Diesel Buses</span>
          </div>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900">
            {impact.equivalentDieselBusesRemoved} removed
          </p>
        </div>
        <div className="rounded-lg border border-emerald-200/70 bg-white px-2.5 py-2">
          <div className="flex items-center gap-1 font-semibold text-slate-700">
            <Trees className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span className="truncate">Winter Offset</span>
          </div>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900">
            {impact.winterTreesOffset.toLocaleString()} trees
          </p>
        </div>
        <div className="rounded-lg border border-emerald-200/70 bg-white px-2.5 py-2">
          <div className="flex items-center gap-1 font-semibold text-slate-700">
            <Wind className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span className="truncate">Block PM2.5</span>
          </div>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-800">
            −{impact.estimatedNeighborhoodPm25DropPercent}% drop
          </p>
        </div>
      </div>
    </div>
  );
}
