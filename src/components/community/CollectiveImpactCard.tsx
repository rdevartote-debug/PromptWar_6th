"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  BarChart3,
  Bus,
  CarFront,
  Check,
  ClipboardCopy,
  Leaf,
  Trees,
  Wind,
} from "lucide-react";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import { computeCollectiveImpact, getAqiTierTheme } from "@/lib/calculations";
import {
  COLLECTIVE_MAX_HOUSEHOLDS,
  COLLECTIVE_MIN_HOUSEHOLDS,
  QUICK_HOUSEHOLD_PRESETS,
} from "@/lib/constants";
import type { AirQualityScenario } from "@/lib/types";

interface CollectiveImpactCardProps {
  scenario: AirQualityScenario;
  households: number;
  onChangeHouseholds: (next: number) => void;
}

const LazyCollectiveImpactBarChart = dynamic(
  () =>
    import("@/components/community/CollectiveImpactBarChart").then(
      (mod) => mod.CollectiveImpactBarChart
    ),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-label="Loading neighborhood impact bar chart"
        className="h-full w-full rounded-lg bg-slate-100 animate-pulse"
      />
    ),
  }
);

export function CollectiveImpactCard({
  scenario,
  households,
  onChangeHouseholds,
}: CollectiveImpactCardProps) {
  const theme = useMemo(
    () => getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25),
    [scenario.aqi, scenario.pollutants.pm25]
  );
  const impact = useMemo(
    () => computeCollectiveImpact(households),
    [households]
  );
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
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800 shrink-0">
            <BarChart3 className="h-4.5 w-4.5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Community Shield · Together We Cut More Smog
            </span>
            <h1 className="mt-0.5 text-base sm:text-lg font-semibold text-slate-900">
              See What Happens When Neighbors Join In — {scenario.locationName}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Slide to see how much smoke disappears when families in your building, school, or block share simple daily habits.
            </p>
          </div>
        </div>

        <span
          className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-300 ${theme.pillBgClass} ${theme.pillTextClass} ${theme.pillBorderClass}`}
        >
          AQI {scenario.aqi} · {theme.label}
        </span>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="households-slider"
                className="text-xs font-semibold text-slate-800"
              >
                Participating Households in Neighborhood / RWA
              </label>
              <span className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-sm font-bold tabular-nums text-slate-900">
                {households.toLocaleString()} families
              </span>
            </div>

            <input
              id="households-slider"
              type="range"
              aria-label="Participating households in neighborhood or RWA"
              aria-valuemin={COLLECTIVE_MIN_HOUSEHOLDS}
              aria-valuemax={COLLECTIVE_MAX_HOUSEHOLDS}
              aria-valuenow={households}
              min={COLLECTIVE_MIN_HOUSEHOLDS}
              max={COLLECTIVE_MAX_HOUSEHOLDS}
              step={10}
              value={households}
              aria-valuetext={`${households.toLocaleString()} participating households`}
              onChange={(e) => onChangeHouseholds(Number(e.target.value))}
              className="w-full accent-slate-900 cursor-pointer"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_HOUSEHOLD_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={households === preset}
                    onClick={() => onChangeHouseholds(preset)}
                    className={`rounded-md border px-2 py-1 font-mono tabular-nums text-[11px] font-medium active:scale-95 transition-all cursor-pointer ${
                      households === preset
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                    }`}
                  >
                    {preset.toLocaleString()}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-500">
                Range: {COLLECTIVE_MIN_HOUSEHOLDS} –{" "}
                {COLLECTIVE_MAX_HOUSEHOLDS.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-3">
              <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Wind className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="truncate">Tailpipe PM2.5</span>
              </div>
              <p
                className="mt-1 font-mono text-xl sm:text-2xl font-bold tracking-tight tabular-nums"
                style={{ color: theme.accentTextHex }}
              >
                {impact.weeklyTailpipePm25Kg}
              </p>
              <p className="text-[11px] text-slate-500">kg cut / week</p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-3">
              <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Leaf className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">CO₂ Saved</span>
              </div>
              <p className="mt-1 font-mono text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-emerald-700">
                {impact.weeklyCo2Tons}
              </p>
              <p className="text-[11px] text-slate-500">tons / week</p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-3">
              <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <CarFront className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                <span className="truncate">Cars Off Road</span>
              </div>
              <p className="mt-1 font-mono text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-slate-900">
                {impact.equivalentCarsOffRoad.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-500">daily trips cut</p>
            </div>
          </div>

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
                    <Check className="h-3 w-3 text-emerald-700" />
                    <span>Copied Summary Card</span>
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-3 w-3" />
                    <span>Share Impact Card</span>
                  </>
                )}
              </button>
            </div>
            <div
              role="status"
              aria-live="polite"
              className="sr-only"
            >
              {copiedSummary ? "Neighborhood impact summary card copied to clipboard." : ""}
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="rounded-lg border border-emerald-200/70 bg-white px-2.5 py-2">
                <div className="flex items-center gap-1 font-semibold text-slate-700">
                  <Bus className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  <span className="truncate">Diesel Buses</span>
                </div>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900">
                  {impact.equivalentDieselBusesRemoved} removed
                </p>
              </div>
              <div className="rounded-lg border border-emerald-200/70 bg-white px-2.5 py-2">
                <div className="flex items-center gap-1 font-semibold text-slate-700">
                  <Trees className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  <span className="truncate">Winter Offset</span>
                </div>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900">
                  {impact.winterTreesOffset.toLocaleString()} trees
                </p>
              </div>
              <div className="rounded-lg border border-emerald-200/70 bg-white px-2.5 py-2">
                <div className="flex items-center gap-1 font-semibold text-slate-700">
                  <Wind className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  <span className="truncate">Block PM2.5</span>
                </div>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-800">
                  −{impact.estimatedNeighborhoodPm25DropPercent}% drop
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold text-slate-900">
                Weekly Smoke &amp; Carbon Cut by Neighborhood Size
              </h2>
              <p className="text-[11px] text-slate-500">
                Comparing your {households.toLocaleString()} families against larger neighborhood goals
              </p>
            </div>
          </div>

          <div
            className="h-60 w-full"
            role="img"
            aria-label={`Neighborhood collective impact bar chart for ${households.toLocaleString()} participating households in ${scenario.locationName}: ${impact.weeklyTailpipePm25Kg} kilograms tailpipe PM2.5 cut and ${impact.weeklyCo2Tons} tons CO2 avoided per week, equivalent to ${impact.equivalentCarsOffRoad.toLocaleString()} cars off local roads.`}
          >
            <SectionErrorBoundary title="Neighborhood impact chart unavailable.">
              <LazyCollectiveImpactBarChart
                chartSeries={impact.chartSeries}
                accentHex={theme.accentHex}
              />
            </SectionErrorBoundary>
          </div>

          <div className="sr-only">
            <table>
              <caption>
                Weekly tailpipe PM2.5 and CO2 reductions by neighborhood
                participation tier
              </caption>
              <thead>
                <tr>
                  <th scope="col">Tier</th>
                  <th scope="col">Tailpipe PM2.5 Cut (kg/week)</th>
                  <th scope="col">CO2 Avoided (tons/week)</th>
                </tr>
              </thead>
              <tbody>
                {impact.chartSeries.map((entry) => (
                  <tr key={entry.tier}>
                    <td>{entry.tier}</td>
                    <td>{entry.pm25KgWeek}</td>
                    <td>{entry.co2TonsWeek}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
