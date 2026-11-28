"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildClientAiCacheKey,
  useVayuGuardData,
} from "@/components/VayuGuardDataContext";
import { DailyImpactBanner } from "@/components/routine/DailyImpactBanner";
import { RoutineSkeleton } from "@/components/routine/RoutineSkeleton";
import { RoutineTimeline } from "@/components/routine/RoutineTimeline";
import { SustainableSwapCard } from "@/components/routine/SustainableSwapCard";
import {
  computeDailyRoutineImpact,
  getAqiTierTheme,
} from "@/lib/calculations";
import type {
  AirQualityScenario,
  DailyRoutinePlan,
  FamilyProfile,
} from "@/lib/types";

interface DailyRoutineViewProps {
  scenario: AirQualityScenario;
  familyProfile: FamilyProfile;
  onOpenProfileModal: () => void;
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

export function DailyRoutineView({
  scenario,
  familyProfile,
  onOpenProfileModal,
}: DailyRoutineViewProps) {
  const { routineCache, setRoutinePlan, toggleRoutineSwap } =
    useVayuGuardData();

  const cacheKey = useMemo(
    () => buildClientAiCacheKey(scenario, familyProfile),
    [scenario, familyProfile]
  );

  const cachedEntry = routineCache[cacheKey];
  const plan = cachedEntry?.plan ?? null;
  const checkedSwapIds = useMemo(
    () => cachedEntry?.checkedSwapIds ?? [],
    [cachedEntry?.checkedSwapIds]
  );

  const [isLoading, setIsLoading] = useState<boolean>(() => !cachedEntry);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  const theme = useMemo(
    () => getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25),
    [scenario.aqi, scenario.pollutants.pm25]
  );

  const fetchRoutineData = useCallback(
    async (signal: AbortSignal): Promise<DailyRoutinePlan> => {
      const res = await fetch("/api/ai/routine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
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

      const json: DailyRoutinePlan = await res.json();
      return json;
    },
    [familyProfile, scenario]
  );

  const handleRegenerate = useCallback(async () => {
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchRoutineData(controller.signal);
      if (controller.signal.aborted) return;
      setRoutinePlan(cacheKey, data);
    } catch (err) {
      if (isAbortError(err)) return;
      setErrorMessage("Could not generate today's routine. Please retry.");
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [cacheKey, fetchRoutineData, setRoutinePlan]);

  useEffect(() => {
    if (cachedEntry) {
      return;
    }

    const controller = new AbortController();
    activeAbortRef.current = controller;

    const timer = window.setTimeout(() => {
      if (controller.signal.aborted) return;
      setIsLoading(true);
      setErrorMessage(null);
      fetchRoutineData(controller.signal)
        .then((data) => {
          if (controller.signal.aborted) return;
          setRoutinePlan(cacheKey, data);
        })
        .catch((err) => {
          if (isAbortError(err)) return;
          setErrorMessage("Could not generate today's routine. Please retry.");
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        });
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cachedEntry, cacheKey, fetchRoutineData, setRoutinePlan]);

  const handleToggleSwap = useCallback(
    (swapId: string) => {
      toggleRoutineSwap(cacheKey, swapId);
    },
    [cacheKey, toggleRoutineSwap]
  );

  const handleTriggerRegenerate = useCallback(() => {
    void handleRegenerate();
  }, [handleRegenerate]);

  const swaps = useMemo(() => plan?.lowEmissionSwaps ?? [], [plan]);
  const impact = useMemo(
    () => computeDailyRoutineImpact(swaps, checkedSwapIds),
    [swaps, checkedSwapIds]
  );

  const showLoading = isLoading && !plan;

  return (
    <section className="space-y-6">
      <DailyImpactBanner
        plan={plan}
        impact={impact}
        totalSwaps={swaps.length}
        theme={theme}
        isLoading={showLoading}
        onOpenProfileModal={onOpenProfileModal}
        onRegenerate={handleTriggerRegenerate}
      />

      {showLoading && <RoutineSkeleton />}

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs text-rose-900">
          {errorMessage}
        </div>
      )}

      {!showLoading && plan && (
        <>
          <div
            className="rounded-2xl border border-slate-200/80 bg-white p-5 border-l-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-colors duration-300"
            style={{ borderLeftColor: theme.accentHex }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Today&apos;s Plan at a Glance · {scenario.locationName}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors duration-300 ${theme.pillBgClass} ${theme.pillTextClass} ${theme.pillBorderClass}`}
              >
                AQI {scenario.aqi} · {theme.label}
              </span>
            </div>
            <p className="text-sm font-medium text-slate-900 leading-relaxed">
              {plan.executiveSummary}
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <RoutineTimeline timeBlocks={plan.timeBlocks} />

            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <h2 className="text-sm font-semibold text-slate-900">
                  Simple Swaps That Help Today
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Check the steps your family will try today to update your impact score.
                </p>

                <div className="mt-4 space-y-3.5">
                  {plan.lowEmissionSwaps.map((swap) => (
                    <SustainableSwapCard
                      key={swap.id}
                      swap={swap}
                      isChecked={checkedSwapIds.includes(swap.id)}
                      onToggle={handleToggleSwap}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
