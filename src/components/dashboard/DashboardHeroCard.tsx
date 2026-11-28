"use client";

import { motion } from "framer-motion";
import { Cigarette, Gauge, ShieldAlert } from "lucide-react";
import { BUDGET_LABELS } from "@/lib/profile";
import type {
  AirQualityScenario,
  AqiTierTheme,
  FamilyProfile,
  TailoredFamilyAlert,
} from "@/lib/types";

interface DashboardHeroCardProps {
  scenario: AirQualityScenario;
  theme: AqiTierTheme;
  cigaretteEquivalent: string;
  familyAlert: TailoredFamilyAlert;
  familyProfile: FamilyProfile;
  onOpenProfileModal: () => void;
}

export function DashboardHeroCard({
  scenario,
  theme,
  cigaretteEquivalent,
  familyAlert,
  familyProfile,
  onOpenProfileModal,
}: DashboardHeroCardProps) {
  return (
    <motion.div
      animate={{ borderTopColor: theme.accentHex }}
      transition={{ duration: 0.45, ease: "easeInOut" }}
      className="rounded-2xl border border-slate-200/80 border-t-4 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Location, Tier, Cigarette Metric, & Health Advisory */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors duration-300 ${theme.pillBgClass} ${theme.pillTextClass} ${theme.pillBorderClass}`}
            >
              <span
                className={`h-2 w-2 rounded-full transition-colors duration-300 ${theme.dotClass}`}
              />
              Health Risk: {theme.label} ({theme.pm25RangeLabel})
            </span>
            <span className="text-xs text-slate-500">
              {scenario.regionLabel}
            </span>
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
              {scenario.locationName}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              {theme.advisoryHeadline}{" "}
              {scenario.civicAlert !== theme.advisoryHeadline
                ? scenario.civicAlert
                : ""}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Live AQI Score
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span
                  className="font-mono text-3xl font-bold tracking-tight tabular-nums transition-colors duration-300"
                  style={{ color: theme.accentTextHex }}
                >
                  {scenario.aqi}
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  US AQI
                </span>
              </div>
              {scenario.europeanAqi !== undefined && (
                <p className="mt-0.5 text-[11px] text-slate-600 font-mono tabular-nums">
                  EU AQI: {scenario.europeanAqi}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Dominant Pollutant
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold tracking-tight text-slate-900">
                  {scenario.dominantPollutant}
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600 font-mono tabular-nums">
                <Gauge className="h-3 w-3 text-slate-400" />
                {scenario.pollutants.pm25} µg/m³ PM2.5
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Daily Lung Impact
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <Cigarette className="h-4 w-4 text-slate-700 shrink-0" />
                <span className="font-mono text-2xl font-bold tracking-tight tabular-nums text-slate-900">
                  ~{cigaretteEquivalent}
                </span>
                <span className="text-xs font-medium text-slate-600">
                  cigs / day
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Like breathing smoke from ~{cigaretteEquivalent} cigarettes today
              </p>
            </div>
          </div>
        </div>

        {/* Right: Tailored Household Alert Card */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors duration-300 ${theme.pillBgClass} ${theme.pillTextClass} ${theme.pillBorderClass}`}
            >
              <ShieldAlert className="h-3 w-3" />
              {familyAlert.severityBadge}
            </span>
            <button
              type="button"
              onClick={onOpenProfileModal}
              className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
            >
              Edit Profile
            </button>
          </div>

          <p className="text-xs font-semibold text-slate-900 leading-relaxed">
            {familyAlert.headline}
          </p>

          <ul className="space-y-1.5">
            {familyAlert.bullets.map((bullet) => (
              <li
                key={bullet}
                className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed"
              >
                <span
                  className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 transition-colors duration-300 ${theme.dotClass}`}
                />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 border-t border-slate-200/80">
            <span>
              Budget:{" "}
              <strong className="text-slate-700">
                {BUDGET_LABELS[familyProfile.budgetPreference]}
              </strong>
            </span>
            <span>·</span>
            <span>
              Purifier:{" "}
              <strong className="text-slate-700">
                {familyProfile.ownsAirPurifier ? "Owned" : "None"}
              </strong>
            </span>
            <span>·</span>
            <span>
              Stove:{" "}
              <strong className="uppercase text-slate-700">
                {familyProfile.cookingFuel}
              </strong>
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
