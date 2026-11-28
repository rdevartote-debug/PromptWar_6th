import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { generateStructuredAI } from "@/lib/ai-runner";
import { BoundedTtlCache } from "@/lib/cache";
import {
  analyzeVentilationAndLockdown,
  analyzeWinterSmogDynamics,
  computeDailyRoutineImpact,
  getAqiTierTheme,
} from "@/lib/calculations";
import {
  getCommunityPledgesServerSnapshot,
  loadCommunityPledges,
  saveCommunityPledges,
  subscribeToCommunityPledges,
} from "@/lib/community";
import {
  COMMUNITY_PLEDGES_STORAGE_KEY,
  FAMILY_PROFILE_STORAGE_KEY,
} from "@/lib/constants";
import {
  buildCommunityBriefFallback,
  buildIaqFallback,
  buildRoutineFallback,
} from "@/lib/fallbacks";
import * as geminiModule from "@/lib/gemini";
import { SCENARIO_PRESETS } from "@/lib/presets";
import {
  buildTailoredFamilyAlert,
  DEFAULT_FAMILY_PROFILE,
  getEffectiveCityFromProfile,
  getFamilyProfileServerSnapshot,
  loadFamilyProfile,
  subscribeToFamilyProfile,
} from "@/lib/profile";
import { getClientIp } from "@/lib/rate-limit";

describe("generateStructuredAI", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const schema = z.object({ answer: z.string() });
  const fallback = { answer: "fallback", source: "demo-fallback" as const };

  it("returns cached result on hit, and calls Gemini + caches on miss", async () => {
    const cache = new BoundedTtlCache<{ answer: string; source: string }>(60_000);
    vi.spyOn(geminiModule, "isGeminiConfigured").mockReturnValue(true);
    const genSpy = vi.spyOn(geminiModule, "generateWithModelFallback").mockResolvedValue({
      text: '```json\n{"answer": "live-ok"}\n```',
      model: "gemini-2.5-flash",
    });

    const first = await generateStructuredAI({
      cacheKey: "k1",
      prompt: "p",
      systemInstruction: "s",
      outputSchema: schema,
      fallback,
      cacheStore: cache,
      mapResult: (parsed) => ({ answer: parsed.answer, source: "gemini" }),
    });
    expect(first.cacheHit).toBe(false);
    expect(first.result.answer).toBe("live-ok");
    expect(genSpy).toHaveBeenCalledTimes(1);

    const second = await generateStructuredAI({
      cacheKey: "k1",
      prompt: "p",
      systemInstruction: "s",
      outputSchema: schema,
      fallback,
      cacheStore: cache,
      mapResult: (parsed) => ({ answer: parsed.answer, source: "gemini" }),
    });
    expect(second.cacheHit).toBe(true);
    expect(second.result.answer).toBe("live-ok");
    expect(genSpy).toHaveBeenCalledTimes(1);
  });

  it("returns fallback when Gemini returns null, invalid JSON, or schema mismatch", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const cache = new BoundedTtlCache<{ answer: string; source: string }>(60_000);
    vi.spyOn(geminiModule, "isGeminiConfigured").mockReturnValue(true);

    vi.spyOn(geminiModule, "generateWithModelFallback").mockResolvedValueOnce(null);
    const r1 = await generateStructuredAI({
      prompt: "p",
      systemInstruction: "s",
      outputSchema: schema,
      fallback,
      cacheStore: cache,
      mapResult: (p) => ({ answer: p.answer, source: "gemini" }),
    });
    expect(r1.result.answer).toBe("fallback");

    vi.spyOn(geminiModule, "generateWithModelFallback").mockResolvedValueOnce({
      text: "{bad-json",
      model: "gemini-2.5-flash",
    });
    const r2 = await generateStructuredAI({
      prompt: "p",
      systemInstruction: "s",
      outputSchema: schema,
      fallback,
      cacheStore: cache,
      mapResult: (p) => ({ answer: p.answer, source: "gemini" }),
    });
    expect(r2.result.answer).toBe("fallback");

    vi.spyOn(geminiModule, "generateWithModelFallback").mockResolvedValueOnce({
      text: '{"wrong": 123}',
      model: "gemini-2.5-flash",
    });
    const r3 = await generateStructuredAI({
      prompt: "p",
      systemInstruction: "s",
      outputSchema: schema,
      fallback,
      cacheStore: cache,
      mapResult: (p) => ({ answer: p.answer, source: "gemini" }),
    });
    expect(r3.result.answer).toBe("fallback");
    errSpy.mockRestore();
  });
});

describe("Winter Smog Diagnostics, Routine Impact, Profile Alerts & Community Storage", () => {
  it("analyzes winter smog dynamics for severe and moderate scenarios", () => {
    const severe = analyzeWinterSmogDynamics(SCENARIO_PRESETS["delhi-winter-peak"]);
    expect(severe.signals).toHaveLength(3);
    expect(severe.headline).toContain("Cold air is trapping smoke");

    const moderate = analyzeWinterSmogDynamics(SCENARIO_PRESETS["bengaluru-moderate"]);
    expect(moderate.signals).toHaveLength(3);
  });

  it("computes daily routine impact and tailored family alerts across profile variants", () => {
    const impact = computeDailyRoutineImpact(
      [
        {
          id: "s1",
          category: "Cat",
          currentHabit: "Old",
          sustainableAlternative: "New",
          directImpactMetrics: {
            co2SavedKg: 2.5,
            pm25AvoidedGrams: 4.0,
            personalExposureReductionPercent: 20,
          },
          whyItMatters: "Because",
        },
      ],
      ["s1"]
    );
    expect(impact.cleanAirScore).toBe(100);

    const carBiomassAlert = buildTailoredFamilyAlert(
      SCENARIO_PRESETS["delhi-winter-peak"],
      {
        ...DEFAULT_FAMILY_PROFILE,
        isConfigured: true,
        locationPreset: "Custom",
        customCity: "Noida",
        commuteMode: "car",
        cookingFuel: "biomass",
        ownsAirPurifier: true,
        sensitiveGroups: ["seniors-65-plus", "pregnant-members"],
      }
    );
    expect(carBiomassAlert.bullets.length).toBeGreaterThan(0);
    expect(
      getEffectiveCityFromProfile({
        ...DEFAULT_FAMILY_PROFILE,
        isConfigured: true,
        locationPreset: "Custom",
        customCity: "Noida",
      })
    ).toBe("Noida");

    const wfhZeroAlert = buildTailoredFamilyAlert(
      SCENARIO_PRESETS["bengaluru-moderate"],
      {
        ...DEFAULT_FAMILY_PROFILE,
        isConfigured: true,
        commuteMode: "work-from-home",
        budgetPreference: "zero-cost-diy",
      }
    );
    expect(wfhZeroAlert.headline).toContain("Work from Home");

    const twoWheelerAlert = buildTailoredFamilyAlert(
      {
        ...SCENARIO_PRESETS["delhi-winter-peak"],
        pollutants: { ...SCENARIO_PRESETS["delhi-winter-peak"].pollutants, pm25: 150 },
      },
      {
        ...DEFAULT_FAMILY_PROFILE,
        isConfigured: true,
        commuteMode: "two-wheeler",
        cookingFuel: "lpg",
        budgetPreference: "budget-friendly",
      }
    );
    expect(twoWheelerAlert.bullets.length).toBeGreaterThan(0);

    const walkHepaAlert = buildTailoredFamilyAlert(
      {
        ...SCENARIO_PRESETS["delhi-winter-peak"],
        pollutants: { ...SCENARIO_PRESETS["delhi-winter-peak"].pollutants, pm25: 80 },
      },
      {
        ...DEFAULT_FAMILY_PROFILE,
        isConfigured: true,
        commuteMode: "walk-cycle",
        cookingFuel: "induction",
        budgetPreference: "full-tech-hepa",
      }
    );
    expect(walkHepaAlert.bullets.length).toBeGreaterThan(0);

    const lowPmAlert = buildTailoredFamilyAlert(
      {
        ...SCENARIO_PRESETS["bengaluru-moderate"],
        pollutants: { ...SCENARIO_PRESETS["bengaluru-moderate"].pollutants, pm25: 20 },
      },
      { ...DEFAULT_FAMILY_PROFILE, isConfigured: false, commuteMode: "public-transit" }
    );
    expect(lowPmAlert.severityBadge).toBe("Default Household Profile");

    expect(computeDailyRoutineImpact([], []).cleanAirScore).toBe(40);
  });

  it("persists and recovers community pledges from localStorage", () => {
    window.localStorage.setItem(COMMUNITY_PLEDGES_STORAGE_KEY, "{bad");
    const defaults = loadCommunityPledges();
    expect(defaults.length).toBe(getCommunityPledgesServerSnapshot().length);

    const updated = defaults.map((p, i) => (i === 0 ? { ...p, joined: true } : p));
    saveCommunityPledges(updated);
    expect(loadCommunityPledges()[0]?.joined).toBe(true);
  });

  it("builds deterministic fallbacks across car/biomass/purifier-owned variants", () => {
    const routine = buildRoutineFallback({
      profile: {
        ...DEFAULT_FAMILY_PROFILE,
        commuteMode: "car",
        cookingFuel: "biomass",
        ownsAirPurifier: true,
        hasCrossVentilation: false,
        sensitiveGroups: [
          "children-under-10",
          "seniors-65-plus",
          "asthma-respiratory",
          "pregnant-members",
        ],
      },
      airQuality: {
        locationName: "Delhi",
        aqi: 420,
        pm25: 280,
        pm10: 410,
        windKmh: 4,
        inversionRisk: "Severe",
        bestWindow: { startHour: "13:00", endHour: "16:00", avgPm25: 180 },
        lockdownZones: [],
      },
    });
    expect(routine.memberGuidance?.length).toBe(5);

    const iaq = buildIaqFallback({
      profile: {
        ownsAirPurifier: true,
        cookingFuel: "biomass",
        dwellingType: "independent-house",
        hasCrossVentilation: false,
        budgetPreference: "full-tech-hepa",
      },
      airQuality: {
        locationName: "Delhi",
        aqi: 420,
        pm25: 280,
        pm10: 410,
      },
    });
    expect(iaq.hacks.length).toBeGreaterThanOrEqual(8);

    const brief = buildCommunityBriefFallback({
      airQuality: {
        locationName: "Delhi",
        aqi: 120,
        pm25: 45,
        pm10: 80,
        windKmh: 12,
        inversionRisk: "Low",
        bestWindow: { startHour: "13:00", endHour: "16:00", avgPm25: 30 },
      },
      participatingHouseholds: 100,
      audience: "School & Parents",
    });
    expect(brief.whatsappNotice).toContain("Delhi".toUpperCase());

    const routineTwoWheeler = buildRoutineFallback({
      profile: {
        ...DEFAULT_FAMILY_PROFILE,
        commuteMode: "two-wheeler",
        cookingFuel: "lpg",
        ownsAirPurifier: false,
        hasCrossVentilation: true,
        sensitiveGroups: [],
      },
      airQuality: {
        locationName: "Pune",
        aqi: 140,
        pm25: 80,
        pm10: 120,
        windKmh: 9,
        inversionRisk: "Moderate",
        bestWindow: { startHour: "13:00", endHour: "16:00", avgPm25: 50 },
        lockdownZones: [],
      },
    });
    expect(routineTwoWheeler.timeBlocks).toHaveLength(4);

    const iaqNoPurifier = buildIaqFallback({
      profile: {
        ownsAirPurifier: false,
        cookingFuel: "lpg",
        dwellingType: "apartment",
        hasCrossVentilation: true,
        budgetPreference: "zero-cost-diy",
      },
      airQuality: {
        locationName: "Pune",
        aqi: 140,
        pm25: 80,
        pm10: 120,
      },
    });
    expect(iaqNoPurifier.hacks.length).toBeGreaterThanOrEqual(8);

    const briefSevere = buildCommunityBriefFallback({
      airQuality: {
        locationName: "Delhi",
        aqi: 350,
        pm25: 200,
        pm10: 320,
        windKmh: 4,
        inversionRisk: "Severe",
        bestWindow: { startHour: "13:00", endHour: "16:00", avgPm25: 130 },
      },
      participatingHouseholds: 500,
      audience: "RWA & Neighborhood",
      activePledges: ["Drive 1"],
    });
    expect(briefSevere.whatsappNotice).toContain("Drive 1");

    expect(analyzeVentilationAndLockdown([]).bestWindow.startHour).toBe("13:00");
    expect(getAqiTierTheme(40).severity).toBe("good");
    expect(getAqiTierTheme(450).severity).toBe("severe-plus");
    expect(getEffectiveCityFromProfile(DEFAULT_FAMILY_PROFILE)).toBeNull();
    expect(
      getEffectiveCityFromProfile({
        ...DEFAULT_FAMILY_PROFILE,
        isConfigured: true,
        locationPreset: "Delhi NCR",
      })
    ).toBe("Delhi NCR");
    expect(getFamilyProfileServerSnapshot()).toEqual(DEFAULT_FAMILY_PROFILE);
    subscribeToFamilyProfile(() => {})();
    subscribeToCommunityPledges(() => {})();
    expect(
      getClientIp(
        new Request("http://localhost", { headers: { "x-real-ip": "10.0.0.1" } })
      )
    ).toBe("10.0.0.1");
    expect(getClientIp(new Request("http://localhost"))).toBe("local-anonymous");

    window.localStorage.removeItem(FAMILY_PROFILE_STORAGE_KEY);
    expect(loadFamilyProfile().totalMembers).toBe(4);
    window.localStorage.setItem(
      FAMILY_PROFILE_STORAGE_KEY,
      JSON.stringify({ totalMembers: 99 })
    );
    expect(loadFamilyProfile().totalMembers).toBe(4);

    window.localStorage.setItem(
      COMMUNITY_PLEDGES_STORAGE_KEY,
      JSON.stringify([{ bad: true }])
    );
    expect(loadCommunityPledges().length).toBe(
      getCommunityPledgesServerSnapshot().length
    );
  });
});
