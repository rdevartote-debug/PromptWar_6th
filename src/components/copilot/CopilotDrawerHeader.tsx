"use client";

import { Bot, X } from "lucide-react";
import type { AirQualityScenario, AqiTierTheme } from "@/lib/types";

interface CopilotDrawerHeaderProps {
  scenario: AirQualityScenario;
  theme: AqiTierTheme;
  totalMembers: number;
  onClose: () => void;
}

/**
 * Drawer top accent bar, header title, and live telemetry summary strip for the AI Copilot.
 */
export function CopilotDrawerHeader({
  scenario,
  theme,
  totalMembers,
  onClose,
}: CopilotDrawerHeaderProps) {
  return (
    <>
      <div className={`h-1.5 w-full ${theme.barClass}`} />

      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-900 text-white">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h2
              id="copilot-drawer-title"
              className="text-sm font-semibold text-slate-900"
            >
              Ask VayuGuard Copilot
            </h2>
            <p className="text-xs text-slate-500">
              {scenario.shortLabel} ·{" "}
              <span className="font-mono tabular-nums font-medium">
                AQI {scenario.aqi}
              </span>{" "}
              · {totalMembers} members
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Copilot drawer"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-slate-200 bg-slate-50 px-5 py-2.5 text-xs text-slate-600 flex items-center justify-between gap-2">
        <span>
          PM2.5:{" "}
          <strong className="font-mono tabular-nums text-slate-900">
            {scenario.pollutants.pm25} µg/m³
          </strong>
        </span>
        <span>
          Open Windows:{" "}
          <strong className="font-mono tabular-nums text-slate-900">
            {scenario.ventilationAnalysis.bestWindow.startHour}–
            {scenario.ventilationAnalysis.bestWindow.endHour}
          </strong>
        </span>
        <span
          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${theme.pillBgClass} ${theme.pillTextClass} ${theme.pillBorderClass}`}
        >
          {theme.label}
        </span>
      </div>
    </>
  );
}
