"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { ThermometerSnowflake } from "lucide-react";
import { analyzeWinterSmogDynamics } from "@/lib/calculations";
import type { AirQualityScenario, AqiTierTheme } from "@/lib/types";

interface HourlySmogChartCardProps {
  scenario: AirQualityScenario;
  theme: AqiTierTheme;
}

const LazyHourlySmogAreaChart = dynamic(
  () =>
    import("@/components/dashboard/HourlySmogAreaChart").then(
      (mod) => mod.HourlySmogAreaChart
    ),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-label="Loading hourly smog forecast chart"
        className="h-full w-full rounded-xl bg-slate-100/80 animate-pulse"
      />
    ),
  }
);

/**
 * Dashboard card displaying the 24-hour smog forecast with lazy-loaded Recharts chart
 * and screen-reader accessible plain-text summary.
 */
export function HourlySmogChartCard({
  scenario,
  theme,
}: HourlySmogChartCardProps) {
  const { bestWindow, lockdownZones } = scenario.ventilationAnalysis;
  const primaryLockdown = lockdownZones[0];

  const winterDiagnostic = useMemo(
    () => analyzeWinterSmogDynamics(scenario),
    [scenario]
  );

  const { peakPoint, chartAriaLabel, milestoneRows } = useMemo(() => {
    const peak = scenario.hourlyTrend.reduce(
      (best, pt) => (pt.pm25 > best.pm25 ? pt : best),
      scenario.hourlyTrend[0] ?? { hour: "00:00", pm25: 0, aqi: 0 }
    );
    const lockdownText = primaryLockdown
      ? `Peak smog lockdown window is ${primaryLockdown.startHour} to ${primaryLockdown.endHour}, reaching ${peak.pm25} micrograms per cubic meter at ${peak.hour}.`
      : `Peak PM2.5 reaches ${peak.pm25} micrograms per cubic meter at ${peak.hour}.`;

    const label = `24-hour PM2.5 smog forecast chart for ${scenario.locationName}. Safest window to open windows is ${bestWindow.startHour} to ${bestWindow.endHour} averaging ${bestWindow.avgPm25} micrograms per cubic meter. ${lockdownText}`;

    const rows = scenario.hourlyTrend.filter((_, idx) => idx % 4 === 0);
    return {
      peakPoint: peak,
      chartAriaLabel: label,
      milestoneRows: rows,
    };
  }, [
    bestWindow.avgPm25,
    bestWindow.endHour,
    bestWindow.startHour,
    primaryLockdown,
    scenario.hourlyTrend,
    scenario.locationName,
  ]);

  return (
    <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Today&apos;s Hour-by-Hour Smog Forecast
          </h2>
          <p className="text-xs text-slate-600">
            Green shows the best time to open windows; red shows peak smog hours when it&apos;s safer to stay indoors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-medium text-emerald-900">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-xs bg-emerald-600"
            />
            Best Time to Open Windows: {bestWindow.startHour}–
            {bestWindow.endHour}
          </span>
          {primaryLockdown && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 font-medium text-rose-900">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-xs bg-rose-600"
              />
              Peak Smog — Stay Indoors: {primaryLockdown.startHour}–
              {primaryLockdown.endHour}
            </span>
          )}
        </div>
      </div>

      <div className="h-64 w-full" role="img" aria-label={chartAriaLabel}>
        <LazyHourlySmogAreaChart
          hourlyTrend={scenario.hourlyTrend}
          accentHex={theme.accentHex}
          bestStart={bestWindow.startHour}
          bestEnd={bestWindow.endHour}
          lockdownZones={lockdownZones}
        />
      </div>

      <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5">
            <ThermometerSnowflake
              className="h-4 w-4 text-slate-700"
              aria-hidden="true"
            />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-800">
              Why Today&apos;s Smog Is Trapped
            </span>
          </div>
          <span className="text-[11px] font-medium text-slate-600">
            {winterDiagnostic.headline}
          </span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {winterDiagnostic.signals.map((sig) => (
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
                    sig.severity === "critical"
                      ? "bg-rose-50 text-rose-800 border border-rose-200"
                      : sig.severity === "high"
                        ? "bg-amber-50 text-amber-900 border border-amber-200"
                        : "bg-slate-100 text-slate-700 border border-slate-200"
                  }`}
                >
                  {sig.value}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 leading-snug">
                {sig.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="sr-only">
        <p>
          Hourly PM2.5 summary for {scenario.locationName}: Peak smog is{" "}
          {peakPoint.pm25} micrograms per cubic meter at {peakPoint.hour}.
          Safest ventilation window is {bestWindow.startHour} to{" "}
          {bestWindow.endHour} (average {bestWindow.avgPm25} micrograms per
          cubic meter).
        </p>
        <table>
          <caption>Sampled 24-hour PM2.5 and AQI levels</caption>
          <thead>
            <tr>
              <th scope="col">Hour</th>
              <th scope="col">PM2.5 (µg/m³)</th>
              <th scope="col">US AQI</th>
            </tr>
          </thead>
          <tbody>
            {milestoneRows.map((pt) => (
              <tr key={pt.hour}>
                <td>{pt.hour}</td>
                <td>{pt.pm25}</td>
                <td>{pt.aqi}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
