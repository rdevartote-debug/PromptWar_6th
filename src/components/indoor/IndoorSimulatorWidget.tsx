"use client";

import { motion } from "framer-motion";
import {
  CheckCircle2,
  Circle,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { SimulatorMetricsGrid } from "@/components/indoor/SimulatorMetricsGrid";
import { getAqiTierTheme } from "@/lib/calculations";
import { BUDGET_LABELS } from "@/lib/profile";
import type {
  AirQualityScenario,
  FamilyProfile,
  IaqHack,
  IaqHacksResponse,
  IndoorSimulationResult,
} from "@/lib/types";

interface IndoorSimulatorWidgetProps {
  scenario: AirQualityScenario;
  familyProfile: FamilyProfile;
  data: IaqHacksResponse | null;
  hacks: IaqHack[];
  appliedHacks: IaqHack[];
  appliedHackIds: string[];
  simulation: IndoorSimulationResult;
  isLoading: boolean;
  onToggleHack: (id: string) => void;
  onResetHacks: () => void;
  onOpenProfileModal: () => void;
  onRefresh: () => void;
}

export function IndoorSimulatorWidget({
  scenario,
  familyProfile,
  data,
  hacks,
  appliedHacks,
  appliedHackIds,
  simulation,
  isLoading,
  onToggleHack,
  onResetHacks,
  onOpenProfileModal,
  onRefresh,
}: IndoorSimulatorWidgetProps) {
  const indoorTheme = getAqiTierTheme(
    simulation.simulatedIndoorAqi,
    simulation.simulatedIndoorPm25
  );
  const outdoorTheme = getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800 shrink-0">
            <FlaskConical className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900">
                How Clean Your Home Air Gets
              </h1>
              {data && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                    data.source === "gemini"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-slate-100 text-slate-700"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {data.source === "gemini"
                    ? `Gemini (${data.model ?? "Flash"})`
                    : "Demo Mode"}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Without fixes, about 65% of outside smog leaks indoors (~
              {simulation.baselineIndoorPm25} µg/m³). Turn on steps below to see how much
              cleaner your rooms get.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenProfileModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 active:scale-[0.98] transition-all cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{BUDGET_LABELS[familyProfile.budgetPreference]}</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7 space-y-4">
          <SimulatorMetricsGrid
            scenario={scenario}
            outdoorTheme={outdoorTheme}
            indoorTheme={indoorTheme}
            simulation={simulation}
            appliedCount={appliedHacks.length}
          />

          {hacks.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Quick Steps You Can Try Today
              </p>
              <div className="flex flex-wrap gap-1.5">
                {hacks.slice(0, 6).map((hack) => {
                  const active = appliedHackIds.includes(hack.id);
                  return (
                    <motion.button
                      key={`sim-${hack.id}`}
                      type="button"
                      role="switch"
                      aria-checked={active}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onToggleHack(hack.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                      }`}
                    >
                      {active ? (
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-emerald-600 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="h-3.5 w-3.5 text-slate-300 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate max-w-[190px]">{hack.title}</span>
                      <span className="font-mono tabular-nums text-[10px] text-slate-500">
                        −{hack.indoorReductionPercent}%
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>How Each Step Helps</span>
            </span>
            {appliedHacks.length > 0 && (
              <button
                type="button"
                onClick={onResetHacks}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-900 underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          {appliedHacks.length === 0 ? (
            <p className="text-xs text-slate-600 leading-relaxed">
              No home steps turned on yet. Click any step on the left or on a room card
              below to see how much cleaner your home air gets.
            </p>
          ) : (
            <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {appliedHacks.map((h) => (
                <li
                  key={`why-${h.id}`}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{h.title}</span>
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-emerald-700 shrink-0">
                      −{h.indoorReductionPercent}%
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                    {h.impactExplanation}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
