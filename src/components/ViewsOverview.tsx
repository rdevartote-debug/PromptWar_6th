"use client";

import { useSyncExternalStore } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cigarette,
  Eye,
  Gauge,
  Home,
  MessageSquareText,
  ShieldAlert,
  SlidersHorizontal,
  Thermometer,
  Wind,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CommunityShieldView } from "@/components/CommunityShieldView";
import { DailyRoutineView } from "@/components/DailyRoutineView";
import { IndoorAirLabView } from "@/components/IndoorAirLabView";
import { getAqiTierTheme, getCigaretteEquivalent } from "@/lib/aqi";
import {
  BUDGET_LABELS,
  buildTailoredFamilyAlert,
} from "@/lib/profile";
import type {
  AirQualityScenario,
  FamilyProfile,
  HourlyAqiPoint,
  NavTabId,
} from "@/lib/types";

interface ViewsOverviewProps {
  scenario: AirQualityScenario;
  activeTab: NavTabId;
  familyProfile: FamilyProfile;
  onOpenCopilot: () => void;
  onOpenProfileModal: () => void;
}

const emptySubscribe = () => () => {};

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: HourlyAqiPoint }>;
  bestStart: string;
  bestEnd: string;
  lockdownZones: AirQualityScenario["ventilationAnalysis"]["lockdownZones"];
}

function Pm25ChartTooltip({
  active,
  payload,
  bestStart,
  bestEnd,
  lockdownZones,
}: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const pt = payload[0].payload;

  const isVent = pt.hour >= bestStart && pt.hour <= bestEnd;
  const isLockdown = lockdownZones.some(
    (z) => pt.hour >= z.startHour && pt.hour <= z.endHour
  );

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-md text-xs">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-1 mb-1.5">
        <span className="font-mono font-semibold text-slate-900">
          {pt.hour}
        </span>
        {isVent ? (
          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
            Best Ventilation
          </span>
        ) : isLockdown ? (
          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
            Smog Lockdown
          </span>
        ) : (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
            Transition
          </span>
        )}
      </div>
      <div className="space-y-0.5 text-slate-700">
        <p>
          PM2.5:{" "}
          <strong className="font-mono tabular-nums text-slate-900">
            {pt.pm25} µg/m³
          </strong>
        </p>
        <p>
          AQI:{" "}
          <strong className="font-mono tabular-nums text-slate-900">
            {pt.aqi}
          </strong>
          {pt.windKmh !== undefined && (
            <span className="text-slate-500"> · Wind {pt.windKmh} km/h</span>
          )}
        </p>
      </div>
    </div>
  );
}

export function ViewsOverview({
  scenario,
  activeTab,
  familyProfile,
  onOpenCopilot,
  onOpenProfileModal,
}: ViewsOverviewProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const theme = getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25);
  const cigs = getCigaretteEquivalent(scenario.pollutants.pm25);
  const familyAlert = buildTailoredFamilyAlert(scenario, familyProfile);
  const { bestWindow, lockdownZones } = scenario.ventilationAnalysis;

  if (activeTab === "routine") {
    return (
      <DailyRoutineView
        scenario={scenario}
        familyProfile={familyProfile}
        onOpenProfileModal={onOpenProfileModal}
      />
    );
  }

  if (activeTab === "indoor-lab") {
    return (
      <IndoorAirLabView
        scenario={scenario}
        familyProfile={familyProfile}
        onOpenProfileModal={onOpenProfileModal}
      />
    );
  }

  if (activeTab === "community-shield") {
    return <CommunityShieldView scenario={scenario} />;
  }

  // Main Dashboard Overview
  return (
    <section className="space-y-6">
      {/* First-visit Onboarding Strip if Family Profile isn't customized yet */}
      {!familyProfile.isConfigured && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 shrink-0">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Personalize VayuGuard for your household
              </p>
              <p className="text-xs text-slate-500">
                Set your city, sensitive family members, commute mode, and indoor purifier setup for tailored risk alerts.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenProfileModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Configure Family Profile</span>
          </button>
        </div>
      )}

      {/* Hero AQI Card + Tailored Family Alert */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Location, Tier, Cigarette Metric, & Health Advisory */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${theme.pillBgClass} ${theme.pillTextClass} ${theme.pillBorderClass}`}
              >
                <span className={`h-2 w-2 rounded-full ${theme.dotClass}`} />
                Health Risk: {theme.label} ({theme.pm25RangeLabel})
              </span>
              <span className="text-xs text-slate-500">
                {scenario.regionLabel}
              </span>
            </div>

            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                {scenario.locationName}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                {theme.advisoryHeadline}{" "}
                {scenario.civicAlert !== theme.advisoryHeadline
                  ? scenario.civicAlert
                  : ""}
              </p>
            </div>

            {/* Primary Numeric Readout Strip */}
            <div className="grid gap-3 sm:grid-cols-3">
              {/* Live AQI Score */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Live AQI Score
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    className="font-mono text-3xl font-bold tracking-tight tabular-nums"
                    style={{ color: theme.accentHex }}
                  >
                    {scenario.aqi}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    US AQI
                  </span>
                </div>
                {scenario.europeanAqi !== undefined && (
                  <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                    EU AQI: {scenario.europeanAqi}
                  </p>
                )}
              </div>

              {/* Dominant Pollutant */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Dominant Pollutant
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold text-slate-900">
                    {scenario.dominantPollutant}
                  </span>
                </div>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600 font-mono tabular-nums">
                  <Gauge className="h-3 w-3 text-slate-400" />
                  {scenario.pollutants.pm25} µg/m³ PM2.5
                </p>
              </div>

              {/* Cigarette-Equivalent Metric */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  24h Inhalation Burden
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <Cigarette className="h-4 w-4 text-slate-700 shrink-0" />
                  <span className="font-mono text-xl font-bold tabular-nums text-slate-900">
                    ~{cigs}
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    cigs / day
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Equivalent to smoking ~{cigs} cigarettes today
                </p>
              </div>
            </div>
          </div>

          {/* Right: Tailored Household Alert Card */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${theme.pillBgClass} ${theme.pillTextClass} ${theme.pillBorderClass}`}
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
                    className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 ${theme.dotClass}`}
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 border-t border-slate-200/80">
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
                Cooking:{" "}
                <strong className="uppercase text-slate-700">
                  {familyProfile.cookingFuel}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive 24-Hour PM2.5 Curve with Shaded Ventilation & Lockdown Zones */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                24-Hour PM2.5 Forecast &amp; Thermal Inversion Zones
              </h2>
              <p className="text-xs text-slate-500">
                Shaded emerald window marks safest outdoor/ventilation hours; rose bands mark peak smog lockdown traps.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-medium text-emerald-800">
                <span className="h-2 w-2 rounded-xs bg-emerald-500" />
                Best Ventilation: {bestWindow.startHour}–{bestWindow.endHour}
              </span>
              {lockdownZones[0] && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 font-medium text-rose-800">
                  <span className="h-2 w-2 rounded-xs bg-rose-500" />
                  Peak Lockdown: {lockdownZones[0].startHour}–
                  {lockdownZones[0].endHour}
                </span>
              )}
            </div>
          </div>

          <div className="h-64 w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={scenario.hourlyTrend}
                  margin={{ top: 12, right: 12, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="pm25Fill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor={theme.accentHex}
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="95%"
                        stopColor={theme.accentHex}
                        stopOpacity={0.03}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#E2E8F0"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="hour"
                    interval={2}
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                    unit=" "
                  />

                  {/* Best Ventilation Window Shaded Zone */}
                  <ReferenceArea
                    x1={bestWindow.startHour}
                    x2={bestWindow.endHour}
                    fill="#10B981"
                    fillOpacity={0.14}
                    stroke="#10B981"
                    strokeOpacity={0.35}
                    strokeDasharray="3 3"
                    label={{
                      value: "Best Ventilation",
                      position: "insideTop",
                      fill: "#047857",
                      fontSize: 10,
                      fontWeight: 600,
                    }}
                  />

                  {/* Peak Smog Lockdown Shaded Zones */}
                  {lockdownZones.map((zone, idx) => (
                    <ReferenceArea
                      key={`${zone.startHour}-${zone.endHour}-${idx}`}
                      x1={zone.startHour}
                      x2={zone.endHour}
                      fill="#E11D48"
                      fillOpacity={0.11}
                      stroke="#E11D48"
                      strokeOpacity={0.3}
                      strokeDasharray="3 3"
                      label={{
                        value: "Smog Lockdown",
                        position: "insideTop",
                        fill: "#BE123C",
                        fontSize: 10,
                        fontWeight: 600,
                      }}
                    />
                  ))}

                  <Tooltip
                    content={
                      <Pm25ChartTooltip
                        bestStart={bestWindow.startHour}
                        bestEnd={bestWindow.endHour}
                        lockdownZones={lockdownZones}
                      />
                    }
                  />

                  <Area
                    type="monotone"
                    dataKey="pm25"
                    name="PM2.5 (µg/m³)"
                    stroke={theme.accentHex}
                    strokeWidth={2.25}
                    fill="url(#pm25Fill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full rounded-lg bg-slate-50 animate-pulse" />
            )}
          </div>
        </div>

        {/* Immediate Protective Protocol & Meteorology */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Immediate Action Protocol
            </h2>

            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  {scenario.pollutants.pm25 > 60 ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                  <span>Respiratory Protection</span>
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  {theme.maskGuidance}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <Home className="h-3.5 w-3.5 text-slate-600" />
                  <span>Ventilation Timing</span>
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Best window today:{" "}
                  <strong className="font-mono text-slate-900">
                    {bestWindow.startHour}–{bestWindow.endHour}
                  </strong>{" "}
                  (avg {bestWindow.avgPm25} µg/m³). {theme.ventilationGuidance}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                <div className="rounded-lg border border-slate-200 px-2.5 py-2">
                  <div className="flex items-center gap-1 text-slate-500 text-[11px]">
                    <Thermometer className="h-3 w-3" />
                    <span>Temp</span>
                  </div>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                    {scenario.weather.tempC}°C
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 px-2.5 py-2">
                  <div className="flex items-center gap-1 text-slate-500 text-[11px]">
                    <Wind className="h-3 w-3" />
                    <span>Wind</span>
                  </div>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                    {scenario.weather.windKmh} km/h
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 px-2.5 py-2">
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
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-900 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            <span>Ask AI Copilot About Today&apos;s Exposure</span>
          </button>
        </div>
      </div>

      {/* Pollutant Telemetry Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: "PM2.5",
            value: `${scenario.pollutants.pm25}`,
            unit: "µg/m³",
          },
          {
            label: "PM10",
            value: `${scenario.pollutants.pm10}`,
            unit: "µg/m³",
          },
          { label: "NO₂", value: `${scenario.pollutants.no2}`, unit: "µg/m³" },
          { label: "O₃", value: `${scenario.pollutants.o3}`, unit: "µg/m³" },
          { label: "CO", value: `${scenario.pollutants.co}`, unit: "mg/m³" },
          { label: "SO₂", value: `${scenario.pollutants.so2}`, unit: "µg/m³" },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {item.label}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
              {item.value}{" "}
              <span className="text-[11px] font-normal text-slate-500">
                {item.unit}
              </span>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
