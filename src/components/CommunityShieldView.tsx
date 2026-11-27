"use client";

import { useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  CarFront,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Leaf,
  Loader2,
  MapPin,
  Megaphone,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  Wind,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getAqiTierTheme } from "@/lib/aqi";
import {
  PLEDGE_CATEGORIES,
  computeCollectiveImpact,
  getCommunityPledgesServerSnapshot,
  loadCommunityPledges,
  saveCommunityPledges,
  subscribeToCommunityPledges,
} from "@/lib/community";
import type {
  AirQualityScenario,
  BriefAudience,
  CommunityBriefResponse,
  CommunityPledge,
  PledgeCategory,
} from "@/lib/types";

interface CommunityShieldViewProps {
  scenario: AirQualityScenario;
}

const emptySubscribe = () => () => {};

const QUICK_HOUSEHOLD_PRESETS = [50, 250, 1000, 2500, 5000] as const;
const AUDIENCE_OPTIONS: BriefAudience[] = [
  "Combined Civic Notice",
  "School & Parents",
  "RWA & Neighborhood",
];

let pledgeSeq = 0;

export function CommunityShieldView({ scenario }: CommunityShieldViewProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const pledges = useSyncExternalStore(
    subscribeToCommunityPledges,
    loadCommunityPledges,
    getCommunityPledgesServerSnapshot
  );

  const [households, setHouseholds] = useState<number>(500);
  const [isPostFormOpen, setIsPostFormOpen] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] =
    useState<PledgeCategory>("Mobility & Carpool");
  const [newNeighborhood, setNewNeighborhood] = useState("");
  const [newImpactTag, setNewImpactTag] = useState("");
  const [newDescription, setNewDescription] = useState("");

  const [audience, setAudience] = useState<BriefAudience>(
    "Combined Civic Notice"
  );
  const [brief, setBrief] = useState<CommunityBriefResponse | null>(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState<boolean>(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const theme = getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25);
  const impact = computeCollectiveImpact(households);

  function handleToggleJoinPledge(id: string) {
    const updated = pledges.map((p) => {
      if (p.id !== id) return p;
      const nextJoined = !p.joined;
      return {
        ...p,
        joined: nextJoined,
        participants: Math.max(0, p.participants + (nextJoined ? 1 : -1)),
      };
    });
    saveCommunityPledges(updated);
  }

  function handleCreatePledge(e: React.FormEvent) {
    e.preventDefault();
    const title = newTitle.trim();
    const description = newDescription.trim();
    if (!title || !description) return;

    pledgeSeq += 1;
    const created: CommunityPledge = {
      id: `custom-pledge-${pledgeSeq}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 20)}`,
      title,
      category: newCategory,
      neighborhood: newNeighborhood.trim() || scenario.shortLabel,
      description,
      participants: 1,
      joined: true,
      impactTag: newImpactTag.trim() || "Local community smog reduction",
      isCustom: true,
    };

    saveCommunityPledges([created, ...pledges]);
    setNewTitle("");
    setNewNeighborhood("");
    setNewImpactTag("");
    setNewDescription("");
    setIsPostFormOpen(false);
  }

  async function handleGenerateBrief() {
    setIsGeneratingBrief(true);
    setBriefError(null);
    setCopied(false);

    try {
      const activePledgeTitles = pledges
        .filter((p) => p.joined)
        .map((p) => p.title);

      const res = await fetch("/api/ai/community-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          airQuality: {
            locationName: scenario.locationName,
            aqi: scenario.aqi,
            pm25: scenario.pollutants.pm25,
            pm10: scenario.pollutants.pm10,
            windKmh: scenario.weather.windKmh,
            inversionRisk: scenario.weather.inversionRisk,
            bestWindow: scenario.ventilationAnalysis.bestWindow,
          },
          participatingHouseholds: households,
          audience,
          activePledges:
            activePledgeTitles.length > 0
              ? activePledgeTitles
              : pledges.slice(0, 3).map((p) => p.title),
        }),
      });

      if (!res.ok) {
        throw new Error(`Brief API returned ${res.status}`);
      }

      const data = (await res.json()) as CommunityBriefResponse;
      setBrief(data);
    } catch {
      setBriefError("Could not generate community advisory. Please retry.");
    } finally {
      setIsGeneratingBrief(false);
    }
  }

  async function handleCopyNotice() {
    if (!brief) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(brief.whatsappNotice);
      } else {
        const ta = document.createElement("textarea");
        ta.value = brief.whatsappNotice;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  const joinedCount = pledges.filter((p) => p.joined).length;

  return (
    <section className="space-y-6">
      {/* 1. Collective Impact Multiplier (Interactive Slider + Recharts Bar Chart) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800 shrink-0">
              <BarChart3 className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Community Shield · Collective Impact Multiplier
              </span>
              <h1 className="mt-0.5 text-base sm:text-lg font-semibold text-slate-900">
                Neighborhood Resilience Simulator — {scenario.locationName}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Scale today&apos;s low-emission household swaps across your apartment society, school ward, or RWA.
              </p>
            </div>
          </div>

          <span
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${theme.pillBgClass} ${theme.pillTextClass} ${theme.pillBorderClass}`}
          >
            AQI {scenario.aqi} · {theme.label}
          </span>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-center">
          {/* Left: Slider + Collective Metric Cards */}
          <div className="lg:col-span-6 space-y-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="households-slider"
                  className="text-xs font-semibold text-slate-800"
                >
                  Participating Households in Neighborhood / RWA
                </label>
                <span className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-sm font-bold tabular-nums text-slate-900">
                  {households.toLocaleString()} families
                </span>
              </div>

              <input
                id="households-slider"
                type="range"
                min={10}
                max={5000}
                step={10}
                value={households}
                aria-valuetext={`${households.toLocaleString()} participating households`}
                onChange={(e) => setHouseholds(Number(e.target.value))}
                className="w-full accent-slate-900 cursor-pointer"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_HOUSEHOLD_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={households === preset}
                      onClick={() => setHouseholds(preset)}
                      className={`rounded-md border px-2 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                        households === preset
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                      }`}
                    >
                      {preset.toLocaleString()}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-slate-500">
                  Range: 10 – 5,000
                </span>
              </div>
            </div>

            {/* 3 Collective Metric Cards */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
                <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Wind className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">Tailpipe PM2.5</span>
                </div>
                <p
                  className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums"
                  style={{ color: theme.accentHex }}
                >
                  {impact.weeklyTailpipePm25Kg}
                </p>
                <p className="text-[11px] text-slate-500">kg cut / week</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
                <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Leaf className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">CO₂ Saved</span>
                </div>
                <p className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-emerald-700">
                  {impact.weeklyCo2Tons}
                </p>
                <p className="text-[11px] text-slate-500">tons / week</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
                <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <CarFront className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">Cars Off Road</span>
                </div>
                <p className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-900">
                  {impact.equivalentCarsOffRoad.toLocaleString()}
                </p>
                <p className="text-[11px] text-slate-500">daily trips cut</p>
              </div>
            </div>
          </div>

          {/* Right: Recharts Bar Chart */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-slate-50/40 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold text-slate-900">
                  Weekly Pollution Avoided Across Adoption Scales
                </h2>
                <p className="text-[11px] text-slate-500">
                  Comparing your selected {households.toLocaleString()} homes against ward milestones
                </p>
              </div>
            </div>

            <div className="h-60 w-full">
              {mounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={impact.chartSeries}
                    margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E2E8F0"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="tier"
                      tick={{ fontSize: 11, fill: "#475569" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        borderColor: "#E2E8F0",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar
                      dataKey="pm25KgWeek"
                      name="Tailpipe PM2.5 Cut (kg/wk)"
                      radius={[6, 6, 0, 0]}
                    >
                      {impact.chartSeries.map((entry) => (
                        <Cell
                          key={`pm-${entry.tier}`}
                          fill={entry.isSelected ? theme.accentHex : "#94A3B8"}
                        />
                      ))}
                    </Bar>
                    <Bar
                      dataKey="co2TonsWeek"
                      name="CO₂ Avoided (tons/wk)"
                      radius={[6, 6, 0, 0]}
                    >
                      {impact.chartSeries.map((entry) => (
                        <Cell
                          key={`co2-${entry.tier}`}
                          fill={entry.isSelected ? "#059669" : "#CBD5E1"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full rounded-lg bg-slate-100 animate-pulse" />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Neighborhood Clean-Air Pledges & Micro-Actions */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Neighborhood Clean-Air Pledges &amp; Micro-Actions
              </h2>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                {joinedCount} joined
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Join an existing winter smog initiative or post a new drive for your apartment block or school.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsPostFormOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {isPostFormOpen ? (
              <>
                <X className="h-3.5 w-3.5" />
                <span>Close Form</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                <span>Post Local Pledge</span>
              </>
            )}
          </button>
        </div>

        {/* Create New Local Pledge Collapsible Form */}
        <AnimatePresence initial={false}>
          {isPostFormOpen && (
            <motion.form
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleCreatePledge}
              className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pledge-title"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Initiative Title *
                  </label>
                  <input
                    id="pledge-title"
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., Gate-2 No-Idling School Zone"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="pledge-category"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="pledge-category"
                    value={newCategory}
                    onChange={(e) =>
                      setNewCategory(e.target.value as PledgeCategory)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    {PLEDGE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pledge-neighborhood"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Block / School / RWA Location
                  </label>
                  <input
                    id="pledge-neighborhood"
                    type="text"
                    value={newNeighborhood}
                    onChange={(e) => setNewNeighborhood(e.target.value)}
                    placeholder={`e.g., Block B Park (${scenario.shortLabel})`}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="pledge-impact"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Expected Local Benefit
                  </label>
                  <input
                    id="pledge-impact"
                    type="text"
                    value={newImpactTag}
                    onChange={(e) => setNewImpactTag(e.target.value)}
                    placeholder="e.g., Cuts morning gate exhaust"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="pledge-desc"
                  className="block text-[11px] font-semibold text-slate-700 mb-1"
                >
                  Action Steps for Neighbors *
                </label>
                <textarea
                  id="pledge-desc"
                  required
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Describe what participating families commit to do..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPostFormOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Publish Pledge</span>
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Pledges Card Grid */}
        <div className="grid gap-4 md:grid-cols-2">
          {pledges.map((pledge) => (
            <article
              key={pledge.id}
              className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${
                pledge.joined
                  ? "border-emerald-400 bg-emerald-50/25 shadow-xs"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {pledge.category}
                  </span>
                  <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                    {pledge.impactTag}
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {pledge.title}
                  </h3>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span>{pledge.neighborhood}</span>
                  </p>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {pledge.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  <strong className="font-mono tabular-nums text-slate-900">
                    {pledge.participants}
                  </strong>{" "}
                  families
                </span>

                <button
                  type="button"
                  onClick={() => handleToggleJoinPledge(pledge.id)}
                  aria-pressed={pledge.joined}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    pledge.joined
                      ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
                      : "border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {pledge.joined ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Joined Pledge</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5 text-slate-500" />
                      <span>Join Pledge</span>
                    </>
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* 3. AI Community Action Brief Generator */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800 shrink-0">
              <Megaphone className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                AI Community Action Brief Generator
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Draft a ready-to-paste WhatsApp advisory tailored to today&apos;s AQI ({scenario.aqi}) with school recess rules, carpool tips, and local anti-smog steps.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Advisory audience"
              value={audience}
              onChange={(e) => setAudience(e.target.value as BriefAudience)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              {AUDIENCE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void handleGenerateBrief()}
              disabled={isGeneratingBrief}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {isGeneratingBrief ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Drafting Advisory…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Generate RWA / School Advisory</span>
                </>
              )}
            </button>
          </div>
        </div>

        {briefError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
            {briefError}
          </div>
        )}

        {isGeneratingBrief && (
          <div
            aria-busy="true"
            aria-label="Generating community brief"
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3 animate-pulse"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="h-4 w-64 rounded bg-slate-200" />
              <div className="h-7 w-32 rounded-lg bg-slate-200" />
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
              <div className="h-3.5 w-3/4 rounded bg-slate-200" />
              <div className="h-3 w-full rounded bg-slate-100" />
              <div className="h-3 w-5/6 rounded bg-slate-100" />
              <div className="h-3 w-2/3 rounded bg-slate-100" />
            </div>
          </div>
        )}

        {!isGeneratingBrief && brief && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {brief.title}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    brief.source === "gemini"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  {brief.source === "gemini"
                    ? `Gemini (${brief.model ?? "Flash"})`
                    : "Demo Mode"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyNotice()}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  copied
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-100"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied to Clipboard</span>
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    <span>Copy to Clipboard</span>
                  </>
                )}
              </button>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed bg-white rounded-lg border border-slate-200 p-4">
              {brief.whatsappNotice}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
