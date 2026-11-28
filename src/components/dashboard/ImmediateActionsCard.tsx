"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Home,
  MessageSquareText,
  Thermometer,
  Wind,
} from "lucide-react";
import type { AirQualityScenario, AqiTierTheme } from "@/lib/types";

interface ImmediateActionsCardProps {
  scenario: AirQualityScenario;
  theme: AqiTierTheme;
  onOpenCopilot: () => void;
}

export function ImmediateActionsCard({
  scenario,
  theme,
  onOpenCopilot,
}: ImmediateActionsCardProps) {
  const { bestWindow } = scenario.ventilationAnalysis;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4">
      <div className="space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">
          What to Do Right Now
        </h2>

        <div className="space-y-3">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              {scenario.pollutants.pm25 > 60 ? (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              )}
              <span>Mask Guide</span>
            </div>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              {theme.maskGuidance}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Home className="h-3.5 w-3.5 text-slate-600" />
              <span>When to Open Windows</span>
            </div>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Best time today:{" "}
              <strong className="font-mono tabular-nums text-slate-900">
                {bestWindow.startHour}–{bestWindow.endHour}
              </strong>{" "}
              (avg {bestWindow.avgPm25} µg/m³). {theme.ventilationGuidance}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
            <div className="rounded-xl border border-slate-200/80 px-2.5 py-2">
              <div className="flex items-center gap-1 text-slate-500 text-[11px]">
                <Thermometer className="h-3 w-3" />
                <span>Temp</span>
              </div>
              <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                {scenario.weather.tempC}°C
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 px-2.5 py-2">
              <div className="flex items-center gap-1 text-slate-500 text-[11px]">
                <Wind className="h-3 w-3" />
                <span>Wind</span>
              </div>
              <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                {scenario.weather.windKmh} km/h
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 px-2.5 py-2">
              <div className="flex items-center gap-1 text-slate-500 text-[11px]">
                <Eye className="h-3 w-3" />
                <span>Vis</span>
              </div>
              <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                {scenario.weather.visibilityKm} km
              </p>
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenCopilot}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-900 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all cursor-pointer"
      >
        <MessageSquareText className="h-3.5 w-3.5" />
        <span>Ask VayuGuard About Today&apos;s Air</span>
      </button>
    </div>
  );
}
