"use client";

import {
  Activity,
  ChevronDown,
  Compass,
  FlaskConical,
  LayoutDashboard,
  MapPin,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  UserCog,
  Users,
  Wind,
} from "lucide-react";
import { getAqiTierTheme } from "@/lib/aqi";
import { SCENARIO_OPTIONS } from "@/lib/presets";
import type {
  AirQualityScenario,
  FamilyProfile,
  NavTabId,
  ScenarioId,
} from "@/lib/types";

interface TopNavProps {
  scenario: AirQualityScenario;
  selectedScenarioId: ScenarioId;
  activeTab: NavTabId;
  familyProfile: FamilyProfile;
  isCopilotOpen: boolean;
  isLoadingLive: boolean;
  onSelectScenario: (id: ScenarioId) => void;
  onSelectTab: (tab: NavTabId) => void;
  onOpenProfileModal: () => void;
  onToggleCopilot: () => void;
  onRefreshLive: () => void;
}

const NAV_TABS: Array<{
  id: NavTabId;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: "dashboard",
    label: "Dashboard",
    mobileLabel: "Home",
    icon: LayoutDashboard,
  },
  {
    id: "routine",
    label: "Daily Routine",
    mobileLabel: "Routine",
    icon: Compass,
  },
  {
    id: "indoor-lab",
    label: "Indoor Air Lab",
    mobileLabel: "Indoor",
    icon: FlaskConical,
  },
  {
    id: "community-shield",
    label: "Community Shield",
    mobileLabel: "Shield",
    icon: Users,
  },
];

export function TopNav({
  scenario,
  selectedScenarioId,
  activeTab,
  familyProfile,
  isCopilotOpen,
  isLoadingLive,
  onSelectScenario,
  onSelectTab,
  onOpenProfileModal,
  onToggleCopilot,
  onRefreshLive,
}: TopNavProps) {
  const theme = getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25);

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        {/* Dynamic AQI Accent Bar */}
        <div
          className={`h-1.5 w-full transition-colors duration-300 ${theme.barClass}`}
          aria-label={`Current AQI severity bar: ${theme.label}`}
        />

        {/* Primary Top Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 sm:py-3">
            {/* Brand Logo */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="relative flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-900 text-white shadow-xs">
                <Wind className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${theme.dotClass}`}
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm sm:text-base font-semibold tracking-tight text-slate-900">
                    VayuGuard AI
                  </span>
                  <span className="hidden sm:inline-flex items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-600">
                    Civic Air Intel
                  </span>
                </div>
                <p className="text-xs text-slate-500 hidden sm:block">
                  Family &amp; Community Smog Navigation
                </p>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Active Location & Live AQI Status Pill */}
              <div
                className={`flex items-center gap-1.5 sm:gap-2 rounded-full border px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium transition-colors ${theme.pillBgClass} ${theme.pillBorderClass} ${theme.pillTextClass}`}
              >
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${theme.dotClass}`}
                />
                <MapPin className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 opacity-80" />
                <span className="max-w-[96px] sm:max-w-[180px] truncate font-semibold">
                  {scenario.shortLabel}
                </span>
                <span className="opacity-40">|</span>
                <span className="font-mono tabular-nums font-bold">
                  AQI {scenario.aqi}
                </span>
                <span className="hidden md:inline font-semibold">
                  · {theme.label}
                </span>
                {selectedScenarioId === "live" && (
                  <button
                    type="button"
                    onClick={onRefreshLive}
                    aria-label="Refresh live location air quality"
                    title="Refresh live location AQI"
                    className="ml-0.5 rounded-full p-0.5 hover:bg-black/5 transition-colors cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isLoadingLive ? "animate-spin" : ""}`}
                    />
                  </button>
                )}
              </div>

              {/* Prominent Demo Scenario Switcher */}
              <div className="relative flex items-center">
                <label htmlFor="scenario-switcher" className="sr-only">
                  Demo Scenario Switcher
                </label>
                <div className="pointer-events-none absolute left-2.5 flex items-center gap-1.5 text-slate-600">
                  <Activity className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline text-[11px] font-medium uppercase tracking-wide text-slate-600">
                    Scenario:
                  </span>
                </div>
                <select
                  id="scenario-switcher"
                  value={selectedScenarioId}
                  onChange={(e) =>
                    onSelectScenario(e.target.value as ScenarioId)
                  }
                  className="appearance-none rounded-lg border border-slate-300 bg-white py-1.5 pl-8 xl:pl-24 pr-7 text-xs font-medium text-slate-800 shadow-xs hover:border-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 cursor-pointer transition-colors max-w-[165px] sm:max-w-none truncate"
                >
                  {SCENARIO_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-500" />
              </div>

              {/* Family & Lifestyle Profile Button */}
              <button
                type="button"
                onClick={onOpenProfileModal}
                aria-label="Open Family Profile"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 hover:border-slate-400 transition-colors cursor-pointer"
              >
                <UserCog className="h-3.5 w-3.5 text-slate-600" />
                <span className="hidden sm:inline">Family Profile</span>
                <span className="font-mono text-[11px] text-slate-500">
                  ({familyProfile.totalMembers})
                </span>
                {!familyProfile.isConfigured && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-amber-500"
                    title="Profile not customized yet"
                  />
                )}
              </button>

              {/* Desktop AI Copilot Drawer Toggle */}
              <button
                type="button"
                onClick={onToggleCopilot}
                aria-expanded={isCopilotOpen}
                className={`hidden md:inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  isCopilotOpen
                    ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                    : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hover:border-slate-400"
                }`}
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                <span>AI Copilot</span>
              </button>
            </div>
          </div>

          {/* Desktop Navigation Tabs Row */}
          <div className="hidden md:flex items-center justify-between border-t border-slate-100">
            <nav
              aria-label="Primary sections"
              role="tablist"
              className="flex items-center gap-1 py-1.5"
            >
              {NAV_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onSelectTab(tab.id)}
                    className={`relative inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
              <span>{scenario.updatedAtLabel}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md px-1 py-1.5 shadow-lg"
      >
        <div className="grid grid-cols-5 gap-1">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={`mob-${tab.id}`}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => onSelectTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.mobileLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onToggleCopilot}
            aria-expanded={isCopilotOpen}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium transition-colors cursor-pointer ${
              isCopilotOpen
                ? "bg-slate-900 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <MessageSquareText className="h-4 w-4" />
            <span>Copilot</span>
          </button>
        </div>
      </nav>
    </>
  );
}
