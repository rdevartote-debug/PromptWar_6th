"use client";

import { useEffect, useState } from "react";
import { animate, motion, useMotionValue } from "framer-motion";
import { Gauge } from "lucide-react";
import type {
  AirQualityScenario,
  AqiTierTheme,
  IndoorSimulationResult,
} from "@/lib/types";

interface SimulatorMetricsGridProps {
  scenario: AirQualityScenario;
  outdoorTheme: AqiTierTheme;
  indoorTheme: AqiTierTheme;
  simulation: IndoorSimulationResult;
  appliedCount: number;
}

function AnimatedCounter({ value }: { value: number }) {
  const motionVal = useMotionValue(value);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(motionVal, value, {
      duration: 0.45,
      ease: "easeOut",
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
  }, [motionVal, value]);

  return <>{Math.round(display)}</>;
}

export function SimulatorMetricsGrid({
  scenario,
  outdoorTheme,
  indoorTheme,
  simulation,
  appliedCount,
}: SimulatorMetricsGridProps) {
  return (
    <>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        Indoor air quality simulation updated: {simulation.simulatedIndoorAqi}{" "}
        US AQI, {simulation.simulatedIndoorPm25} micrograms per cubic meter,{" "}
        {indoorTheme.label}, {simulation.totalDropPercent} percent cleaner with{" "}
        {appliedCount} steps enabled.
      </div>
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-3">
          <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            Outdoor AQI
          </p>
          <p
            className="mt-1 font-mono text-xl sm:text-2xl font-bold tracking-tight tabular-nums"
            style={{ color: outdoorTheme.accentTextHex }}
          >
            {scenario.aqi}
          </p>
          <p className="text-[11px] text-slate-600 font-mono tabular-nums">
            {scenario.pollutants.pm25} µg/m³
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-3">
          <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            Home Without Fixes
          </p>
          <p className="mt-1 font-mono text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-slate-800">
            {simulation.baselineIndoorAqi}
          </p>
          <p className="text-[11px] text-slate-600 font-mono tabular-nums">
            {simulation.baselineIndoorPm25} µg/m³ (65%)
          </p>
        </div>

        <div
          className={`rounded-xl border px-3 py-3 transition-colors duration-300 ${indoorTheme.pillBgClass} ${indoorTheme.pillBorderClass}`}
        >
          <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-700">
            Your Home Air Now
          </p>
          <p
            className="mt-1 font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums"
            style={{ color: indoorTheme.accentTextHex }}
          >
            <AnimatedCounter value={simulation.simulatedIndoorAqi} />
          </p>
          <p className="text-[11px] font-mono font-semibold tabular-nums text-slate-800">
            <AnimatedCounter value={simulation.simulatedIndoorPm25} /> µg/m³ ·{" "}
            {indoorTheme.label}
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <Gauge className="h-3.5 w-3.5 text-slate-500" />
            <span>Home Air Cleanliness</span>
          </span>
          <span className="font-mono tabular-nums text-xs font-semibold text-emerald-800">
            {simulation.totalDropPercent > 0
              ? `−${simulation.totalDropPercent}% cleaner air (${appliedCount} steps on)`
              : "Turn on steps below to see the drop"}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Simulated indoor air AQI level"
          aria-valuenow={simulation.simulatedIndoorAqi}
          aria-valuemin={0}
          aria-valuemax={450}
          className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200/80"
        >
          <motion.div
            className="h-full rounded-full"
            initial={false}
            animate={{
              width: `${simulation.gaugeWidthPercent}%`,
              backgroundColor: indoorTheme.accentHex,
            }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
          />
        </div>
        <div className="flex justify-between text-[10px] font-mono text-slate-600">
          <span>0 (Good)</span>
          <span>150 (Moderate)</span>
          <span>300 (Very Poor)</span>
          <span>450+ (Severe+)</span>
        </div>
      </div>
    </>
  );
}
