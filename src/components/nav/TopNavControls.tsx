"use client";

import {
  Activity,
  ChevronDown,
  MapPin,
  MessageSquareText,
  RefreshCw,
  UserCog,
} from "lucide-react";
import { SCENARIO_OPTIONS } from "@/lib/constants";
import type {
  AirQualityScenario,
  AqiTierTheme,
  FamilyProfile,
  ScenarioId,
} from "@/lib/types";

interface TopNavControlsProps {
  scenario: AirQualityScenario;
  theme: AqiTierTheme;
  selectedScenarioId: ScenarioId;
  familyProfile: FamilyProfile;
  isCopilotOpen: boolean;
  isLoadingLive: boolean;
  onSelectScenario: (id: ScenarioId) => void;
  onOpenProfileModal: () => void;
  onToggleCopilot: () => void;
  onRefreshLive: () => void;
}

function resolveScenarioId(value: string): ScenarioId {
  const found = SCENARIO_OPTIONS.find((option) => option.id === value);
  return found ? found.id : "live";
}

/**
 * Right-hand navigation controls: live AQI pill, scenario selector, profile button, and AI Copilot toggle.
 */
export function TopNavControls({
  scenario,
  theme,
  selectedScenarioId,
  familyProfile,
  isCopilotOpen,
  isLoadingLive,
  onSelectScenario,
  onOpenProfileModal,
  onToggleCopilot,
  onRefreshLive,
}: TopNavControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className={`flex items-center gap-1.5 sm:gap-2 rounded-full border px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium transition-colors duration-300 shrink-0 ${theme.pillBgClass} ${theme.pillBorderClass} ${theme.pillTextClass}`}
      >
        <span
          className={`h-2 w-2 rounded-full shrink-0 transition-colors duration-300 ${theme.dotClass}`}
        />
        <MapPin
          className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 opacity-80"
          aria-hidden="true"
        />
        <span className="max-w-[90px] sm:max-w-[170px] truncate font-semibold">
          {scenario.shortLabel}
        </span>
        <span className="opacity-40">|</span>
        <span className="font-mono tabular-nums font-bold">AQI {scenario.aqi}</span>
        <span className="hidden lg:inline font-semibold">· {theme.label}</span>
        {selectedScenarioId === "live" && (
          <button
            type="button"
            onClick={onRefreshLive}
            aria-label="Refresh live location air quality"
            title="Refresh live location AQI"
            className="ml-0.5 rounded-full p-0.5 hover:bg-black/5 active:scale-95 transition-all cursor-pointer"
          >
            <RefreshCw
              className={`h-3 w-3 ${isLoadingLive ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {/* Demo Scenario Switcher */}
      <div className="relative flex items-center shrink-0">
        <label htmlFor="scenario-switcher" className="sr-only">
          Demo Scenario Switcher
        </label>
        <div className="pointer-events-none absolute left-2.5 flex items-center gap-1.5 text-slate-600">
          <Activity className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden xl:inline text-[11px] font-medium uppercase tracking-wide text-slate-600">
            Scenario:
          </span>
        </div>
        <select
          id="scenario-switcher"
          value={selectedScenarioId}
          onChange={(e) => onSelectScenario(resolveScenarioId(e.target.value))}
          className="appearance-none rounded-lg border border-slate-300/90 bg-white py-1.5 pl-8 xl:pl-24 pr-7 text-xs font-medium text-slate-800 shadow-2xs hover:border-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 cursor-pointer transition-colors max-w-[158px] sm:max-w-[230px] xl:max-w-none truncate"
        >
          {SCENARIO_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-500"
          aria-hidden="true"
        />
      </div>

      {/* Family Profile Button */}
      <button
        type="button"
        onClick={onOpenProfileModal}
        aria-label="Open Family Profile"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/90 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-800 shadow-2xs hover:bg-slate-50 hover:border-slate-400 active:scale-[0.98] transition-all cursor-pointer shrink-0"
      >
        <UserCog className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
        <span className="hidden sm:inline">Family Profile</span>
        <span className="font-mono tabular-nums text-[11px] text-slate-600">
          ({familyProfile.totalMembers})
        </span>
        {!familyProfile.isConfigured && (
          <span
            className="h-1.5 w-1.5 rounded-full bg-amber-500"
            title="Profile not customized yet"
          />
        )}
      </button>

      {/* Desktop AI Copilot Toggle */}
      <button
        type="button"
        onClick={onToggleCopilot}
        aria-expanded={isCopilotOpen}
        className={`hidden md:inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-2xs active:scale-[0.98] transition-all cursor-pointer shrink-0 ${
          isCopilotOpen
            ? "border-slate-900 bg-slate-900 text-white"
            : "border-slate-300/90 bg-white text-slate-800 hover:bg-slate-50 hover:border-slate-400"
        }`}
      >
        <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
        <span>AI Copilot</span>
      </button>
    </div>
  );
}
