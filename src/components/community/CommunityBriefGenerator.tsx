"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  ClipboardCopy,
  Loader2,
  Megaphone,
  Sparkles,
} from "lucide-react";
import type {
  AirQualityScenario,
  BriefAudience,
  CommunityBriefResponse,
  CommunityPledge,
  FamilyProfile,
} from "@/lib/types";

interface CommunityBriefGeneratorProps {
  scenario: AirQualityScenario;
  familyProfile: FamilyProfile;
  households: number;
  pledges: CommunityPledge[];
}

const AUDIENCE_OPTIONS: BriefAudience[] = [
  "Combined Civic Notice",
  "School & Parents",
  "RWA & Neighborhood",
];

function resolveBriefAudience(value: string): BriefAudience {
  const found = AUDIENCE_OPTIONS.find((opt) => opt === value);
  return found ?? "Combined Civic Notice";
}

export function CommunityBriefGenerator({
  scenario,
  familyProfile,
  households,
  pledges,
}: CommunityBriefGeneratorProps) {
  const [audience, setAudience] = useState<BriefAudience>(
    "Combined Civic Notice"
  );
  const [brief, setBrief] = useState<CommunityBriefResponse | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function handleGenerateBrief() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsGenerating(true);
    setBriefError(null);
    setCopied(false);

    try {
      const activePledgeTitles = pledges
        .filter((p) => p.joined)
        .map((p) => p.title);

      const res = await fetch("/api/ai/community-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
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
          profile: {
            sensitiveGroups: familyProfile.sensitiveGroups,
            commuteMode: familyProfile.commuteMode,
            cookingFuel: familyProfile.cookingFuel,
            budgetPreference: familyProfile.budgetPreference,
          },
        }),
      });

      if (!res.ok) {
        throw new Error(`Brief API returned ${res.status}`);
      }

      const data: CommunityBriefResponse = await res.json();
      if (!controller.signal.aborted) {
        setBrief(data);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setBriefError("Could not generate community advisory. Please retry.");
    } finally {
      if (!controller.signal.aborted) {
        setIsGenerating(false);
      }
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

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-4">
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {copied ? "Neighborhood advisory copied to clipboard." : ""}
      </div>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800 shrink-0">
            <Megaphone className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Shareable RWA &amp; School WhatsApp Notice
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Create a ready-to-forward WhatsApp update for today&apos;s air (AQI{" "}
              {scenario.aqi}) with school recess rules, carpool tips, and dust steps.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Advisory audience"
            value={audience}
            onChange={(e) => setAudience(resolveBriefAudience(e.target.value))}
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
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
          >
            {isGenerating ? (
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

      {isGenerating && (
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

      {!isGenerating && brief && (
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
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer ${
                copied
                  ? "border-emerald-700 bg-emerald-700 text-white"
                  : "border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-100"
              }`}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied to Clipboard" : "Copy to Clipboard"}</span>
            </button>
          </div>
          <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed bg-white rounded-lg border border-slate-200 p-4">
            {brief.whatsappNotice}
          </pre>
        </div>
      )}
    </div>
  );
}
