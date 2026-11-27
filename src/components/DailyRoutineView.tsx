"use client";

import { useCallback, useEffect, useState } from "react";
import { animate, motion, useMotionValue } from "framer-motion";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  Clock,
  FlaskConical,
  Leaf,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { getAqiTierTheme } from "@/lib/aqi";
import type {
  AirQualityScenario,
  DailyRoutinePlan,
  FamilyProfile,
  RoutineRiskLevel,
} from "@/lib/types";

interface DailyRoutineViewProps {
  scenario: AirQualityScenario;
  familyProfile: FamilyProfile;
  onOpenProfileModal: () => void;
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

const RISK_STYLES: Record<
  RoutineRiskLevel,
  { badge: string; dot: string; ring: string }
> = {
  low: {
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-500",
    ring: "ring-emerald-100",
  },
  moderate: {
    badge: "bg-amber-50 text-amber-900 border-amber-200",
    dot: "bg-amber-500",
    ring: "ring-amber-100",
  },
  high: {
    badge: "bg-orange-50 text-orange-900 border-orange-200",
    dot: "bg-orange-500",
    ring: "ring-orange-100",
  },
  critical: {
    badge: "bg-rose-50 text-rose-900 border-rose-200",
    dot: "bg-rose-600",
    ring: "ring-rose-100",
  },
};

export function DailyRoutineView({
  scenario,
  familyProfile,
  onOpenProfileModal,
}: DailyRoutineViewProps) {
  const [plan, setPlan] = useState<DailyRoutinePlan | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [checkedSwapIds, setCheckedSwapIds] = useState<string[]>([]);

  const theme = getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25);

  const fetchRoutineData = useCallback(async () => {
    const res = await fetch("/api/ai/routine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: {
          totalMembers: familyProfile.totalMembers,
          sensitiveGroups: familyProfile.sensitiveGroups,
          commuteMode: familyProfile.commuteMode,
          dwellingType: familyProfile.dwellingType,
          cookingFuel: familyProfile.cookingFuel,
          ownsAirPurifier: familyProfile.ownsAirPurifier,
          hasCrossVentilation: familyProfile.hasCrossVentilation,
          budgetPreference: familyProfile.budgetPreference,
        },
        airQuality: {
          locationName: scenario.locationName,
          aqi: scenario.aqi,
          pm25: scenario.pollutants.pm25,
          pm10: scenario.pollutants.pm10,
          windKmh: scenario.weather.windKmh,
          inversionRisk: scenario.weather.inversionRisk,
          bestWindow: scenario.ventilationAnalysis.bestWindow,
          lockdownZones: scenario.ventilationAnalysis.lockdownZones,
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Routine API returned ${res.status}`);
    }

    return (await res.json()) as DailyRoutinePlan;
  }, [familyProfile, scenario]);

  const handleRegenerate = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchRoutineData();
      setPlan(data);
      setCheckedSwapIds([]);
    } catch {
      setErrorMessage("Could not generate today's routine. Please retry.");
    } finally {
      setIsLoading(false);
    }
  }, [fetchRoutineData]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      setIsLoading(true);
      setErrorMessage(null);
      fetchRoutineData()
        .then((data) => {
          if (!active) return;
          setPlan(data);
          setCheckedSwapIds([]);
        })
        .catch(() => {
          if (!active) return;
          setErrorMessage("Could not generate today's routine. Please retry.");
        })
        .finally(() => {
          if (!active) return;
          setIsLoading(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [fetchRoutineData]);

  function toggleSwap(id: string) {
    setCheckedSwapIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const swaps = plan?.lowEmissionSwaps ?? [];
  const committedSwaps = swaps.filter((s) => checkedSwapIds.includes(s.id));

  const totalCo2Saved = committedSwaps.reduce(
    (sum, s) => sum + s.directImpactMetrics.co2SavedKg,
    0
  );
  const totalPm25Avoided = committedSwaps.reduce(
    (sum, s) => sum + s.directImpactMetrics.pm25AvoidedGrams,
    0
  );
  const totalExposureReduced = Math.min(
    90,
    committedSwaps.reduce(
      (sum, s) => sum + s.directImpactMetrics.personalExposureReductionPercent,
      0
    )
  );
  const cleanAirScore =
    swaps.length > 0
      ? Math.round(40 + (committedSwaps.length / swaps.length) * 60)
      : 40;

  return (
    <section className="space-y-6">
      {/* Live Daily Impact Tracker Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
              <Award className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900">
                Daily Routine &amp; Live Impact Tracker
              </h1>
              <p className="text-xs text-slate-500">
                Check off sustainable swaps below to track your household&apos;s real-time emission &amp; exposure savings today.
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
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 cursor-pointer"
            >
              Edit Profile
            </button>
            <button
              type="button"
              onClick={() => void handleRegenerate()}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>Regenerate</span>
            </button>
          </div>
        </div>

        {/* Cumulative Animated Counters */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>CO₂ Avoided</span>
              <Leaf className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-slate-900">
              <AnimatedNumber value={totalCo2Saved} decimals={1} />{" "}
              <span className="text-xs font-medium text-slate-500">kg</span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
              −<AnimatedNumber value={totalPm25Avoided} decimals={1} /> g PM2.5 avoided
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Exposure Reduced</span>
              <ShieldCheck className="h-3.5 w-3.5 text-slate-700" />
            </div>
            <p
              className="mt-1 font-mono text-3xl font-bold tabular-nums"
              style={{ color: theme.accentHex }}
            >
              <AnimatedNumber value={totalExposureReduced} />
              <span className="text-base font-semibold">%</span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {committedSwaps.length} of {swaps.length || 3} daily swaps committed
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Clean Air Score</span>
              <span className="font-mono text-slate-700">
                {cleanAirScore}/100
              </span>
            </div>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-emerald-700">
              <AnimatedNumber value={cleanAirScore} />
              <span className="text-xs font-medium text-slate-500"> pts</span>
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <motion.div
                className="h-full rounded-full bg-emerald-600"
                initial={false}
                animate={{ width: `${cleanAirScore}%` }}
                transition={{ duration: 0.4, ease: "easeOut" }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Loading Skeleton (Zero Layout Shift) */}
      {isLoading && (
        <div
          aria-busy="true"
          aria-label="Loading daily routine"
          className="space-y-6 animate-pulse"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-5 border-l-4 border-l-slate-300 space-y-2.5">
            <div className="h-3 w-48 rounded bg-slate-200" />
            <div className="h-4 w-full rounded bg-slate-200" />
            <div className="h-4 w-4/5 rounded bg-slate-100" />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="h-4 w-52 rounded bg-slate-200" />
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={`skel-tl-${idx}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                >
                  <div className="flex justify-between">
                    <div className="h-3.5 w-36 rounded bg-slate-200" />
                    <div className="h-4 w-28 rounded-full bg-slate-200" />
                  </div>
                  <div className="h-3 w-3/4 rounded bg-slate-200" />
                  <div className="h-3 w-5/6 rounded bg-slate-100" />
                </div>
              ))}
            </div>

            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3.5">
              <div className="h-4 w-48 rounded bg-slate-200" />
              {[0, 1, 2].map((idx) => (
                <div
                  key={`skel-sw-${idx}`}
                  className="rounded-xl border border-slate-200 p-4 space-y-2.5"
                >
                  <div className="h-3 w-28 rounded bg-slate-200" />
                  <div className="h-3.5 w-full rounded bg-slate-200" />
                  <div className="h-3.5 w-5/6 rounded bg-slate-100" />
                  <div className="h-8 w-full rounded bg-slate-100" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs text-rose-900">
          {errorMessage}
        </div>
      )}

      {!isLoading && plan && (
        <>
          {/* Executive Summary */}
          <div
            className="rounded-xl border border-slate-200 bg-white p-5 border-l-4"
            style={{ borderLeftColor: theme.accentHex }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Today&apos;s Tactical Brief · {scenario.locationName}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${theme.pillBgClass} ${theme.pillTextClass} ${theme.pillBorderClass}`}
              >
                AQI {scenario.aqi} · {theme.label}
              </span>
            </div>
            <p className="text-sm font-medium text-slate-900 leading-relaxed">
              {plan.executiveSummary}
            </p>
          </div>

          {/* Main Grid: 4-Block Vertical Timeline + Interactive Swap Cards */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Vertical Timeline (7 cols) */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Chronological Protection Timeline
                  </h2>
                  <p className="text-xs text-slate-500">
                    Synchronized to your commute, sensitive family members, and 24h inversion curve
                  </p>
                </div>
                <Clock className="h-4 w-4 text-slate-400" />
              </div>

              <div className="relative pl-6 space-y-6 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                {plan.timeBlocks.map((block) => {
                  const style = RISK_STYLES[block.riskLevel];
                  return (
                    <div key={block.id} className="relative">
                      {/* Timeline Node */}
                      <span
                        className={`absolute -left-6 top-1.5 h-4.5 w-4.5 rounded-full border-2 border-white ring-4 ${style.dot} ${style.ring}`}
                      />

                      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {block.periodLabel}
                            </span>
                            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                              {block.timeRange}
                            </span>
                          </div>

                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.badge}`}
                          >
                            {block.statusTag}
                          </span>
                        </div>

                        <p className="mt-2 text-xs font-semibold text-slate-800">
                          {block.headline}
                        </p>

                        <ul className="mt-2 space-y-1.5">
                          {block.actions.map((action, idx) => (
                            <li
                              key={`${block.id}-act-${idx}`}
                              className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed"
                            >
                              <span className="mt-1.5 h-1 w-1 rounded-full bg-slate-400 shrink-0" />
                              <span>{action}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Sustainable Swap Cards (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-semibold text-slate-900">
                  High-Leverage Low-Emission Swaps
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Select the actions your family commits to today to update your impact counters.
                </p>

                <div className="mt-4 space-y-3.5">
                  {plan.lowEmissionSwaps.map((swap) => {
                    const isChecked = checkedSwapIds.includes(swap.id);
                    return (
                      <div
                        key={swap.id}
                        className={`rounded-xl border p-4 transition-all ${
                          isChecked
                            ? "border-emerald-400 bg-emerald-50/40 shadow-xs"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSwap(swap.id)}
                          aria-pressed={isChecked}
                          className="flex w-full items-start gap-3 text-left cursor-pointer"
                        >
                          <div className="mt-0.5 shrink-0">
                            {isChecked ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                            ) : (
                              <Circle className="h-5 w-5 text-slate-300 hover:text-slate-500" />
                            )}
                          </div>
                          <div className="flex-1 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                {swap.category}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  isChecked
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {isChecked ? "Committed" : "Commit Swap"}
                              </span>
                            </div>

                            {/* Habit vs Swap */}
                            <div className="space-y-1 text-xs">
                              <p className="text-slate-500 line-through decoration-slate-300">
                                {swap.currentHabit}
                              </p>
                              <p className="flex items-start gap-1.5 font-semibold text-slate-900">
                                <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                <span>{swap.sustainableAlternative}</span>
                              </p>
                            </div>

                            {/* Direct Impact Metrics */}
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                                −{swap.directImpactMetrics.co2SavedKg} kg CO₂
                              </span>
                              <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                                −{swap.directImpactMetrics.pm25AvoidedGrams} g PM2.5
                              </span>
                              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                                −{swap.directImpactMetrics.personalExposureReductionPercent}% exposure
                              </span>
                            </div>
                          </div>
                        </button>

                        {/* Why It Matters Scientific Explanation */}
                        <div className="mt-3 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-[11px] text-slate-600 leading-relaxed">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-800 mr-1">
                            <FlaskConical className="h-3 w-3 text-slate-500" />
                            Why it matters:
                          </span>
                          {swap.whyItMatters}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
