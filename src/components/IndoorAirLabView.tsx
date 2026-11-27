"use client";

import { useCallback, useEffect, useState } from "react";
import { animate, AnimatePresence, motion, useMotionValue } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Circle,
  DoorOpen,
  FlaskConical,
  Gauge,
  HelpCircle,
  Home,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sofa,
  Sparkles,
  Utensils,
  BedDouble,
} from "lucide-react";
import { calculateAqiFromPm25, getAqiTierTheme } from "@/lib/aqi";
import { BUDGET_LABELS } from "@/lib/profile";
import type {
  AirQualityScenario,
  FamilyProfile,
  IaqDifficulty,
  IaqHack,
  IaqHacksResponse,
  IaqRoom,
} from "@/lib/types";

interface IndoorAirLabViewProps {
  scenario: AirQualityScenario;
  familyProfile: FamilyProfile;
  onOpenProfileModal: () => void;
}

function AnimatedCounter({ value }: { value: number }) {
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

  return <>{Math.round(display)}</>;
}

const ROOM_FILTERS: Array<{
  id: "All" | IaqRoom;
  label: string;
  icon: typeof Home;
}> = [
  { id: "All", label: "All Rooms", icon: Home },
  { id: "Living Room", label: "Living Room", icon: Sofa },
  { id: "Kitchen", label: "Kitchen", icon: Utensils },
  { id: "Bedroom", label: "Bedroom", icon: BedDouble },
  { id: "Entryway", label: "Entryway", icon: DoorOpen },
];

const DIFFICULTY_FILTERS: Array<"All Levels" | IaqDifficulty> = [
  "All Levels",
  "Zero-Cost",
  "Low-Cost DIY",
  "Upgrade",
];

const DIFFICULTY_BADGE_CLASS: Record<IaqDifficulty, string> = {
  "Zero-Cost": "border-emerald-200 bg-emerald-50 text-emerald-800",
  "Low-Cost DIY": "border-amber-200 bg-amber-50 text-amber-900",
  Upgrade: "border-slate-300 bg-slate-100 text-slate-800",
};

const MYTH_VS_FACT_ITEMS = [
  {
    myth: "Indoor houseplants (Snake Plant, Areca Palm) can purify a room during severe winter smog.",
    fact: "NASA's clean-air chamber tests used tightly sealed boxes with the equivalent of hundreds of plants per square meter. Real living rooms exchange air far too quickly for plants to remove meaningful PM2.5 — active HEPA or DIY Corsi-Rosenthal filtration is thousands of times more effective.",
  },
  {
    myth: "Cloth masks, scarves, or loose surgical masks protect against PM2.5 smog.",
    fact: "PM2.5 particles are ≤2.5 microns — ~30× smaller than a human hair — and pass straight through woven cotton and loose gaps around surgical masks. Only electrostatic N95, KN95, FFP2, or N99 respirators with a tight nose-bridge seal filter ≥95% of fine soot.",
  },
  {
    myth: "Burning incense (agarbatti), dhoop, or scented candles freshens stale winter indoor air.",
    fact: "Incense sticks and paraffin candles release heavy bursts of ultrafine PM2.5, polycyclic aromatic hydrocarbons, and VOCs, often spiking closed-room PM2.5 past 500 µg/m³ for hours.",
  },
  {
    myth: "Opening windows early in the morning brings in crisp, clean air.",
    fact: "During winter, nocturnal thermal inversion traps pollutants near ground level between 04:00 and 09:00 AM. Wait for afternoon solar mixing (typically 13:00–16:00) for brief cross-ventilation.",
  },
];

export function IndoorAirLabView({
  scenario,
  familyProfile,
  onOpenProfileModal,
}: IndoorAirLabViewProps) {
  const [data, setData] = useState<IaqHacksResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<"All" | IaqRoom>("All");
  const [selectedDifficulty, setSelectedDifficulty] = useState<
    "All Levels" | IaqDifficulty
  >("All Levels");
  const [appliedHackIds, setAppliedHackIds] = useState<string[]>([]);
  const [isMythCardOpen, setIsMythCardOpen] = useState<boolean>(false);

  const fetchIaqHacks = useCallback(async () => {
    const res = await fetch("/api/ai/iaq-hacks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: {
          ownsAirPurifier: familyProfile.ownsAirPurifier,
          cookingFuel: familyProfile.cookingFuel,
          dwellingType: familyProfile.dwellingType,
          hasCrossVentilation: familyProfile.hasCrossVentilation,
          budgetPreference: familyProfile.budgetPreference,
          totalMembers: familyProfile.totalMembers,
          sensitiveGroups: familyProfile.sensitiveGroups,
        },
        airQuality: {
          locationName: scenario.locationName,
          aqi: scenario.aqi,
          pm25: scenario.pollutants.pm25,
          pm10: scenario.pollutants.pm10,
          windKmh: scenario.weather.windKmh,
          inversionRisk: scenario.weather.inversionRisk,
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`IAQ Hacks API returned ${res.status}`);
    }

    return (await res.json()) as IaqHacksResponse;
  }, [familyProfile, scenario]);

  const handleRegenerate = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const payload = await fetchIaqHacks();
      setData(payload);
      setAppliedHackIds([]);
    } catch {
      setErrorMessage("Could not load indoor air hacks. Please retry.");
    } finally {
      setIsLoading(false);
    }
  }, [fetchIaqHacks]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      setIsLoading(true);
      setErrorMessage(null);
      fetchIaqHacks()
        .then((payload) => {
          if (!active) return;
          setData(payload);
          setAppliedHackIds([]);
        })
        .catch(() => {
          if (!active) return;
          setErrorMessage("Could not load indoor air hacks. Please retry.");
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
  }, [fetchIaqHacks]);

  function toggleHack(id: string) {
    setAppliedHackIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const hacks = data?.hacks ?? [];
  const infiltrationRate = (data?.infiltrationBaselinePercent ?? 65) / 100;
  const baselineIndoorPm25 = Math.max(
    4,
    Math.round(scenario.pollutants.pm25 * infiltrationRate)
  );
  const baselineIndoorAqi = calculateAqiFromPm25(baselineIndoorPm25);

  const appliedHacks = hacks.filter((h) => appliedHackIds.includes(h.id));
  const residualFraction = appliedHacks.reduce(
    (acc, hack) => acc * (1 - hack.indoorReductionPercent / 100),
    1
  );
  const simulatedIndoorPm25 = Math.max(
    4,
    Math.round(baselineIndoorPm25 * residualFraction)
  );
  const simulatedIndoorAqi = calculateAqiFromPm25(simulatedIndoorPm25);
  const totalDropPercent =
    baselineIndoorPm25 > 0
      ? Math.round(
          ((baselineIndoorPm25 - simulatedIndoorPm25) / baselineIndoorPm25) *
            100
        )
      : 0;

  const indoorTheme = getAqiTierTheme(simulatedIndoorAqi, simulatedIndoorPm25);
  const outdoorTheme = getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25);

  const filteredHacks = hacks.filter((hack) => {
    const roomMatch = selectedRoom === "All" || hack.room === selectedRoom;
    const diffMatch =
      selectedDifficulty === "All Levels" ||
      hack.difficulty === selectedDifficulty;
    return roomMatch && diffMatch;
  });

  // Gauge fill percentage (scaled 0..450 AQI for clear visual feedback)
  const gaugeWidthPct = Math.min(
    100,
    Math.max(4, Math.round((simulatedIndoorAqi / 450) * 100))
  );

  return (
    <section className="space-y-6">
      {/* Interactive Indoor AQI Simulator Widget */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800 shrink-0">
              <FlaskConical className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-semibold text-slate-900">
                  Indoor AQI Simulator &amp; DIY Lab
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
                Starts at 65% outdoor infiltration baseline ({baselineIndoorPm25}{" "}
                µg/m³). Toggle indoor measures below to simulate real-time protection.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenProfileModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{BUDGET_LABELS[familyProfile.budgetPreference]}</span>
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
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Simulator Readouts + Visual Gauge */}
        <div className="mt-5 grid gap-5 lg:grid-cols-12 lg:items-center">
          {/* Left: Live Indoor Gauge & Progression */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-3">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Outdoor AQI
                </p>
                <p
                  className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums"
                  style={{ color: outdoorTheme.accentHex }}
                >
                  {scenario.aqi}
                </p>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {scenario.pollutants.pm25} µg/m³
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-3">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Unfiltered Home
                </p>
                <p className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-800">
                  {baselineIndoorAqi}
                </p>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {baselineIndoorPm25} µg/m³ (65%)
                </p>
              </div>

              <div
                className={`rounded-xl border px-3 py-3 transition-colors ${indoorTheme.pillBgClass} ${indoorTheme.pillBorderClass}`}
              >
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Simulated Indoor
                </p>
                <p
                  className="mt-1 font-mono text-2xl sm:text-3xl font-bold tabular-nums"
                  style={{ color: indoorTheme.accentHex }}
                >
                  <AnimatedCounter value={simulatedIndoorAqi} />
                </p>
                <p className="text-[11px] font-mono font-semibold tabular-nums text-slate-700">
                  <AnimatedCounter value={simulatedIndoorPm25} /> µg/m³ ·{" "}
                  {indoorTheme.label}
                </p>
              </div>
            </div>

            {/* Real-Time Visual Indoor Gauge Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <Gauge className="h-3.5 w-3.5 text-slate-500" />
                  <span>Indoor Air Quality Gauge</span>
                </span>
                <span className="font-mono text-xs font-semibold text-emerald-700">
                  {totalDropPercent > 0
                    ? `−${totalDropPercent}% PM2.5 reduction (${appliedHacks.length} applied)`
                    : "Toggle hacks to simulate reduction"}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200">
                <motion.div
                  className="h-full rounded-full"
                  initial={false}
                  animate={{
                    width: `${gaugeWidthPct}%`,
                    backgroundColor: indoorTheme.accentHex,
                  }}
                  transition={{ duration: 0.45, ease: "easeOut" }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-slate-600">
                <span>0 (Good)</span>
                <span>150 (Moderate)</span>
                <span>300 (Very Poor)</span>
                <span>450+ (Severe+)</span>
              </div>
            </div>

            {/* Quick-Toggle Pills synced with Hacks */}
            {hacks.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Quick Home Measure Toggles
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {hacks.slice(0, 6).map((hack) => {
                    const active = appliedHackIds.includes(hack.id);
                    return (
                      <button
                        key={`sim-${hack.id}`}
                        type="button"
                        onClick={() => toggleHack(hack.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                        }`}
                      >
                        {active ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                        )}
                        <span className="truncate max-w-[190px]">
                          {hack.title}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          −{hack.indoorReductionPercent}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Active Reduction Breakdown Explanation */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>Why Your Reading Changed</span>
              </span>
              {appliedHacks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAppliedHackIds([])}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-900 underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            {appliedHacks.length === 0 ? (
              <p className="text-xs text-slate-600 leading-relaxed">
                No home hacks applied yet. Toggle measures on the left or on any room card below to see the exact pollutant mechanism and simulated indoor AQI drop.
              </p>
            ) : (
              <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {appliedHacks.map((h) => (
                  <li
                    key={`why-${h.id}`}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {h.title}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-emerald-700 shrink-0">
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

      {/* Room Filter Tabs & Budget/Difficulty Pills */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        {/* Room Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter indoor air hacks by room"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0"
        >
          {ROOM_FILTERS.map((room) => {
            const Icon = room.icon;
            const active = selectedRoom === room.id;
            const count =
              room.id === "All"
                ? hacks.length
                : hacks.filter((h) => h.room === room.id).length;
            return (
              <button
                key={room.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedRoom(room.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{room.label}</span>
                <span
                  className={`font-mono text-[10px] ${
                    active ? "text-slate-200" : "text-slate-600"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Budget / Difficulty Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {DIFFICULTY_FILTERS.map((diff) => {
            const active = selectedDifficulty === diff;
            return (
              <button
                key={diff}
                type="button"
                onClick={() => setSelectedDifficulty(diff)}
                className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-400"
                }`}
              >
                {diff}
              </button>
            );
          })}
        </div>
      </div>

      {/* Loading Skeleton (Zero Layout Shift) */}
      {isLoading && (
        <div
          aria-busy="true"
          aria-label="Loading indoor air hacks"
          className="grid gap-4 md:grid-cols-2 animate-pulse"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={`skel-iaq-${idx}`}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex gap-2">
                  <div className="h-5 w-20 rounded bg-slate-200" />
                  <div className="h-5 w-20 rounded-full bg-slate-200" />
                </div>
                <div className="h-5 w-16 rounded bg-slate-200" />
              </div>
              <div className="h-4 w-3/4 rounded bg-slate-200" />
              <div className="space-y-2">
                <div className="h-3 w-full rounded bg-slate-100" />
                <div className="h-3 w-5/6 rounded bg-slate-100" />
              </div>
              <div className="h-10 w-full rounded-lg bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs text-rose-900">
          {errorMessage}
        </div>
      )}

      {/* Room Hack Cards Grid */}
      {!isLoading && data && (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredHacks.map((hack: IaqHack) => {
            const isApplied = appliedHackIds.includes(hack.id);
            return (
              <article
                key={hack.id}
                className={`flex flex-col justify-between rounded-xl border p-5 transition-all ${
                  isApplied
                    ? "border-emerald-400 bg-emerald-50/25 shadow-xs"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {hack.room}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          DIFFICULTY_BADGE_CLASS[hack.difficulty]
                        }`}
                      >
                        {hack.difficulty}
                      </span>
                      <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600">
                        {hack.estimatedCost}
                      </span>
                    </div>

                    <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                      −{hack.indoorReductionPercent}% Indoor
                    </span>
                  </div>

                  {/* Title & Pollutant Target */}
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      {hack.title}
                    </h2>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                      Reduces: {hack.targetPollutant}
                    </p>
                  </div>

                  {/* Step-by-Step Instructions */}
                  <ol className="space-y-1.5">
                    {hack.stepByStep.map((step, idx) => (
                      <li
                        key={`${hack.id}-step-${idx}`}
                        className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed"
                      >
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-100 font-mono text-[10px] font-semibold text-slate-700">
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>

                  {/* Impact Explanation */}
                  <p className="rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-[11px] text-slate-600 leading-relaxed">
                    {hack.impactExplanation}
                  </p>
                </div>

                {/* Toggle Button */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">
                    {isApplied
                      ? "Included in Indoor AQI Simulator"
                      : "Simulate impact in your home"}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleHack(hack.id)}
                    aria-pressed={isApplied}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      isApplied
                        ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
                        : "border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50"
                    }`}
                  >
                    {isApplied ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Applied</span>
                      </>
                    ) : (
                      <>
                        <Circle className="h-3.5 w-3.5 text-slate-400" />
                        <span>Apply Hack</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!isLoading && data && filteredHacks.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          No hacks match the selected room and difficulty filters. Try selecting{" "}
          <button
            type="button"
            onClick={() => {
              setSelectedRoom("All");
              setSelectedDifficulty("All Levels");
            }}
            className="font-semibold text-slate-900 underline cursor-pointer"
          >
            All Rooms &amp; All Levels
          </button>
          .
        </div>
      )}

      {/* Collapsible Myth vs. Fact Card */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setIsMythCardOpen((prev) => !prev)}
          aria-expanded={isMythCardOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 shrink-0">
              <HelpCircle className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Winter Smog Myth vs. Fact
              </h2>
              <p className="text-xs text-slate-500">
                Evidence check on houseplants, cloth masks, incense, and early-morning airing
              </p>
            </div>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-slate-500 transition-transform duration-200 shrink-0 ${
              isMythCardOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        <AnimatePresence initial={false}>
          {isMythCardOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-slate-200"
            >
              <div className="grid gap-3 p-5 sm:grid-cols-2 bg-slate-50/40">
                {MYTH_VS_FACT_ITEMS.map((item) => (
                  <div
                    key={item.myth}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 text-rose-600 shrink-0" />
                      <p className="text-xs font-semibold text-slate-900">
                        Myth: {item.myth}
                      </p>
                    </div>
                    <div className="flex items-start gap-2 pt-1 border-t border-slate-100">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <p className="text-xs text-slate-600 leading-relaxed">
                        <strong className="text-emerald-800">Fact:</strong>{" "}
                        {item.fact}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
