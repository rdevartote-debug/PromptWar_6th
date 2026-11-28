"use client";

import { useEffect, useState } from "react";
import { animate, motion, useMotionValue } from "framer-motion";
import { Award, Leaf, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import type {
  AqiTierTheme,
  DailyRoutineImpactSummary,
  DailyRoutinePlan,
} from "@/lib/types";

interface DailyImpactBannerProps {
  plan: DailyRoutinePlan | null;
  impact: DailyRoutineImpactSummary;
  totalSwaps: number;
  theme: AqiTierTheme;
  isLoading: boolean;
  onOpenProfileModal: () => void;
  onRegenerate: () => void;
}

function AnimatedNumber({
  value,
  decimals = 0,
}: {
  value: number;
  decimals?: number;
}) {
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

  return (
    <>{decimals > 0 ? display.toFixed(decimals) : Math.round(display)}</>
  );
}

type ProjectionHorizon = "today" | "week" | "winter";

const HORIZON_CONFIG: Record<
  ProjectionHorizon,
  { label: string; multiplier: number; suffix: string }
> = {
  today: { label: "Today", multiplier: 1, suffix: "today" },
  week: { label: "This Week", multiplier: 7, suffix: "this week" },
  winter: { label: "90-Day Winter", multiplier: 90, suffix: "over 90d winter" },
};

export function DailyImpactBanner({
  plan,
  impact,
  totalSwaps,
  theme,
  isLoading,
  onOpenProfileModal,
  onRegenerate,
}: DailyImpactBannerProps) {
  const [horizon, setHorizon] = useState<ProjectionHorizon>("today");
  const { multiplier, suffix } = HORIZON_CONFIG[horizon];
  const projectedCo2 = impact.totalCo2SavedKg * multiplier;
  const projectedPm25 = impact.totalPm25AvoidedGrams * multiplier;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        Daily clean air score {impact.cleanAirScore} out of 100.{" "}
        {impact.committedCount} of {totalSwaps || 3} swaps committed,{" "}
        {impact.totalCo2SavedKg.toFixed(1)} kilograms CO2 avoided,{" "}
        {impact.totalExposureReducedPercent} percent exposure reduced.
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
            <Award className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-900">
              Your Daily Smog Plan &amp; Impact
            </h1>
            <p className="text-xs text-slate-500">
              Tick off the simple swaps below to see how much smoke and carbon your family avoids today.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {plan && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                plan.source === "gemini"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-slate-100 text-slate-700"
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {plan.source === "gemini"
                ? `Gemini Live (${plan.model ?? "Flash"})`
                : "Demo Mode"}
            </span>
          )}
          <button
            type="button"
            onClick={onOpenProfileModal}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 active:scale-[0.98] transition-all cursor-pointer"
          >
            Edit Profile
          </button>
          <button
            type="button"
            onClick={onRegenerate}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
            <span>Regenerate</span>
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-500">
          Projection Horizon:
        </span>
        <div
          role="group"
          aria-label="Impact projection horizon"
          className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
        >
          {(["today", "week", "winter"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={horizon === key}
              onClick={() => setHorizon(key)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                horizon === key
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {HORIZON_CONFIG[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>CO₂ Avoided</span>
            <Leaf className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <p className="mt-1 font-mono text-3xl font-bold tracking-tight tabular-nums text-slate-900">
            <AnimatedNumber value={projectedCo2} decimals={1} />{" "}
            <span className="text-xs font-medium text-slate-500">kg</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            −<AnimatedNumber value={projectedPm25} decimals={1} /> g
            PM2.5 avoided ({suffix})
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Exposure Reduced</span>
            <ShieldCheck className="h-3.5 w-3.5 text-slate-700" />
          </div>
          <p
            className="mt-1 font-mono text-3xl font-bold tracking-tight tabular-nums"
            style={{ color: theme.accentTextHex }}
          >
            <AnimatedNumber value={impact.totalExposureReducedPercent} />
            <span className="text-base font-semibold">%</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            {impact.committedCount} of {totalSwaps || 3} daily swaps committed
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Clean Air Score</span>
            <span className="font-mono tabular-nums text-slate-700">
              {impact.cleanAirScore}/100
            </span>
          </div>
          <p className="mt-1 font-mono text-3xl font-bold tracking-tight tabular-nums text-emerald-700">
            <AnimatedNumber value={impact.cleanAirScore} />
            <span className="text-xs font-medium text-slate-500"> pts</span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <motion.div
              className="h-full rounded-full bg-emerald-600"
              initial={false}
              animate={{ width: `${impact.cleanAirScore}%` }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
