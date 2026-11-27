import { NextResponse } from "next/server";
import { z } from "zod";
import { getAqiTierTheme } from "@/lib/aqi";
import { generateWithModelFallback, isGeminiConfigured } from "@/lib/gemini";
import {
  BUDGET_LABELS,
  COMMUTE_MODE_LABELS,
  SENSITIVE_GROUP_OPTIONS,
} from "@/lib/profile";
import type { DailyRoutinePlan } from "@/lib/types";

const RoutineRequestSchema = z.object({
  profile: z.object({
    totalMembers: z.number().int().min(1).max(20),
    sensitiveGroups: z.array(
      z.enum([
        "children-under-10",
        "seniors-65-plus",
        "asthma-respiratory",
        "pregnant-members",
      ])
    ),
    commuteMode: z.enum([
      "car",
      "two-wheeler",
      "public-transit",
      "walk-cycle",
      "work-from-home",
    ]),
    dwellingType: z.enum(["apartment", "independent-house"]),
    cookingFuel: z.enum(["lpg", "induction", "biomass"]),
    ownsAirPurifier: z.boolean(),
    hasCrossVentilation: z.boolean(),
    budgetPreference: z.enum([
      "zero-cost-diy",
      "budget-friendly",
      "full-tech-hepa",
    ]),
  }),
  airQuality: z.object({
    locationName: z.string(),
    aqi: z.number(),
    pm25: z.number(),
    pm10: z.number(),
    windKmh: z.number(),
    inversionRisk: z.string(),
    bestWindow: z.object({
      startHour: z.string(),
      endHour: z.string(),
      avgPm25: z.number(),
    }),
    lockdownZones: z.array(
      z.object({
        startHour: z.string(),
        endHour: z.string(),
        peakPm25: z.number(),
        reason: z.string(),
      })
    ),
    hourlySummary: z.string().optional(),
  }),
});

const TimeBlockSchema = z.object({
  id: z.enum(["early-morning", "midday-commute", "evening", "night"]),
  periodLabel: z.string().min(2).max(40),
  timeRange: z.string().min(3).max(30),
  statusTag: z.string().min(2).max(45),
  riskLevel: z.enum(["low", "moderate", "high", "critical"]),
  headline: z.string().min(5).max(160),
  actions: z.array(z.string().min(5).max(240)).min(2).max(4),
});

const SwapSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(2).max(60),
  currentHabit: z.string().min(4).max(180),
  sustainableAlternative: z.string().min(4).max(180),
  directImpactMetrics: z.object({
    co2SavedKg: z.number().min(0).max(50),
    pm25AvoidedGrams: z.number().min(0).max(500),
    personalExposureReductionPercent: z.number().min(1).max(65),
  }),
  whyItMatters: z.string().min(15).max(420),
});

const GeminiRoutinePayloadSchema = z.object({
  executiveSummary: z.string().min(20).max(500),
  timeBlocks: z.array(TimeBlockSchema).length(4),
  lowEmissionSwaps: z.array(SwapSchema).length(3),
});

function buildDeterministicFallback(
  input: z.infer<typeof RoutineRequestSchema>
): DailyRoutinePlan {
  const { profile, airQuality } = input;
  const tier = getAqiTierTheme(airQuality.aqi, airQuality.pm25);
  const { bestWindow, lockdownZones } = airQuality;
  const morningZone = lockdownZones[0];
  const isSevere = airQuality.pm25 > 120;
  const isModerateOrWorse = airQuality.pm25 > 60;

  const sensitiveNames = SENSITIVE_GROUP_OPTIONS.filter((g) =>
    profile.sensitiveGroups.includes(g.id)
  ).map((g) => g.shortLabel);

  const sensitiveLabel =
    sensitiveNames.length > 0
      ? sensitiveNames.join(", ")
      : `${profile.totalMembers}-member household`;

  const commuteText = COMMUTE_MODE_LABELS[profile.commuteMode];

  const executiveSummary = isSevere
    ? `${airQuality.locationName} is trapped under a ${airQuality.inversionRisk.toLowerCase()} thermal inversion (AQI ${airQuality.aqi}, PM2.5 ${airQuality.pm25} µg/m³), creating severe respiratory risk for ${sensitiveLabel}. Keep exterior doors sealed until the ${bestWindow.startHour}–${bestWindow.endHour} dispersion window and enforce fitted N95 masks for any ${commuteText} travel.`
    : `${airQuality.locationName} shows ${tier.label} particulate levels (AQI ${airQuality.aqi}, PM2.5 ${airQuality.pm25} µg/m³) with ${airQuality.windKmh} km/h winds. Protect ${sensitiveLabel} during morning traffic peaks and schedule indoor airing strictly during ${bestWindow.startHour}–${bestWindow.endHour}.`;

  const commuteAction =
    profile.commuteMode === "car"
      ? "Run vehicle HVAC on internal recirculation with windows up to cut cabin PM2.5 infiltration by ~60%."
      : profile.commuteMode === "two-wheeler" || profile.commuteMode === "walk-cycle"
        ? "Wear a tight-seal N95/FFP2 mask and avoid lingering behind idling diesel buses at signals."
        : profile.commuteMode === "public-transit"
          ? "Wear a fitted N95 on open platforms and prefer closed AC metro cars over open-window buses."
          : "Keep home-office perimeter doors sealed during rush hour and skip morning outdoor errands.";

  const cookingSwap =
    profile.cookingFuel === "biomass"
      ? {
          id: "swap-cooking",
          category: "Indoor Fuel & Smoke",
          currentHabit: "Cooking dinner on solid biomass / wood stove indoors",
          sustainableAlternative:
            "Use clean induction/electric kettle or LPG with cross-draft chimney",
          directImpactMetrics: {
            co2SavedKg: 2.8,
            pm25AvoidedGrams: 18.4,
            personalExposureReductionPercent: 34,
          },
          whyItMatters:
            "Indoor biomass combustion spikes kitchen PM2.5 past 800 µg/m³ within minutes; switching or venting eliminates ultrafine soot trapped inside closed winter rooms.",
        }
      : {
          id: "swap-cooking",
          category: "Kitchen NO₂ & Aerosol Control",
          currentHabit: "Unvented high-flame frying on LPG during evening lockdown",
          sustainableAlternative:
            "Pressure-cook / steam meals or use induction with lid + exhaust fan",
          directImpactMetrics: {
            co2SavedKg: 0.9,
            pm25AvoidedGrams: 3.6,
            personalExposureReductionPercent: 18,
          },
          whyItMatters:
            "Open gas flames release NO₂ and fine cooking aerosols that cannot disperse when exterior windows are sealed against winter smog, compounding lung inflammation.",
        };

  const commuteSwap =
    profile.commuteMode === "car"
      ? {
          id: "swap-commute",
          category: "Commute & Cold-Start Cut",
          currentHabit: "Solo petrol/diesel cold-start car trips under 5 km",
          sustainableAlternative:
            "Shift short trips to Metro/carpool or batch errands into one warm-engine loop",
          directImpactMetrics: {
            co2SavedKg: 3.2,
            pm25AvoidedGrams: 4.8,
            personalExposureReductionPercent: 22,
          },
          whyItMatters:
            "Cold catalytic converters emit up to 4× more NOx and hydrocarbons in the first 3 minutes; eliminating cold starts during morning inversion directly lowers street-level smog.",
        }
      : {
          id: "swap-commute",
          category: "Peak-Hour Exposure Shift",
          currentHabit: "Commuting or running errands along arterial roads at 08:00",
          sustainableAlternative:
            "Shift flexible trips to midday (12:30–16:00) or use enclosed AC transit",
          directImpactMetrics: {
            co2SavedKg: 1.6,
            pm25AvoidedGrams: 2.9,
            personalExposureReductionPercent: 28,
          },
          whyItMatters:
            "Morning boundary-layer inversion compresses tailpipe PM2.5 near breathing height; shifting transit to afternoon thermal mixing halves inhaled particle dose.",
        };

  const energySwap = {
    id: "swap-dust-energy",
    category: "Errand Batching & Indoor Micro-Climate",
    currentHabit: "Dry broom sweeping indoors & separate afternoon delivery runs",
    sustainableAlternative:
      "Wet-mop floors + consolidate evening groceries into one doorstep pickup",
    directImpactMetrics: {
      co2SavedKg: 1.1,
      pm25AvoidedGrams: 2.4,
      personalExposureReductionPercent: 14,
    },
    whyItMatters:
      "Dry sweeping resuspends settled heavy-metal dust back into indoor air, while batched errands cut idle scooter/van tailpipe emissions in your residential lane.",
  };

  return {
    executiveSummary,
    timeBlocks: [
      {
        id: "early-morning",
        periodLabel: "Early Morning",
        timeRange: morningZone
          ? `${morningZone.startHour} – ${morningZone.endHour}`
          : "05:30 – 09:00",
        statusTag: isSevere ? "Keep Windows Sealed" : "Limit Outdoor Cardio",
        riskLevel: isSevere ? "critical" : isModerateOrWorse ? "high" : "moderate",
        headline: isSevere
          ? "Thermal inversion trap peaks — keep children & seniors indoors"
          : "Morning traffic & cool air elevate ground-level particulates",
        actions: [
          `Postpone outdoor walks or balcony workouts; ${sensitiveLabel} should stay in filtered rooms.`,
          profile.ownsAirPurifier
            ? "Keep bedroom air purifier on High/Auto and seal window/door perimeter gaps."
            : "Place damp rolled towels along main door gaps and avoid dry sweeping.",
        ],
      },
      {
        id: "midday-commute",
        periodLabel: "Midday / Commute",
        timeRange: `${bestWindow.startHour} – ${bestWindow.endHour}`,
        statusTag: isSevere
          ? "Safe 30-Min Airing Window"
          : "Best Ventilation Window",
        riskLevel: airQuality.pm25 > 180 ? "high" : "moderate",
        headline: `Solar warming lifts boundary layer (avg ~${bestWindow.avgPm25} µg/m³)`,
        actions: [
          profile.hasCrossVentilation
            ? `Open opposite windows briefly during ${bestWindow.startHour}–${bestWindow.endHour} to flush indoor CO₂, then reseal.`
            : "Use kitchen/bath exhaust briefly at midday to refresh indoor oxygen.",
          commuteAction,
        ],
      },
      {
        id: "evening",
        periodLabel: "Evening",
        timeRange: "17:30 – 21:00",
        statusTag: isModerateOrWorse ? "N95 Mandatory" : "Monitor Traffic Spike",
        riskLevel: isSevere ? "critical" : isModerateOrWorse ? "high" : "moderate",
        headline:
          "Sunset cooling traps rush-hour exhaust and secondary nitrates",
        actions: [
          "Close all exterior windows before 17:30 before nocturnal inversion re-forms.",
          `Use ${profile.cookingFuel.toUpperCase()} exhaust/hood while preparing dinner and wet-wipe entry surfaces.`,
        ],
      },
      {
        id: "night",
        periodLabel: "Night",
        timeRange: "21:30 – 05:30",
        statusTag: profile.ownsAirPurifier
          ? "HEPA Sleep Mode"
          : "Bedroom Airlock",
        riskLevel: isSevere ? "critical" : "moderate",
        headline: `Protect 8-hour overnight recovery (${BUDGET_LABELS[profile.budgetPreference]})`,
        actions: [
          profile.ownsAirPurifier
            ? "Consolidate family sleeping spaces if needed and run True HEPA continuously on Medium/Quiet."
            : "Keep bedroom doors shut, run ceiling fan low to avoid stirring floor dust, and hydrate well.",
          "Check respiratory comfort for asthma/senior members before sleep and keep rescue inhalers accessible.",
        ],
      },
    ],
    lowEmissionSwaps: [commuteSwap, cookingSwap, energySwap],
    source: "demo-fallback",
    generatedAt: new Date().toISOString(),
  };
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = RoutineRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid routine request payload", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const input = parsed.data;
  try {
    const fallback = buildDeterministicFallback(input);

    if (!isGeminiConfigured()) {
      return NextResponse.json(fallback);
    }

    const { profile, airQuality } = input;
    const sensitiveList =
      profile.sensitiveGroups.length > 0
        ? profile.sensitiveGroups.join(", ")
        : "none";

    const systemInstruction = [
      "You are VayuGuard AI's environmental health & behavioral science planner.",
      "Return ONLY valid raw JSON matching the exact requested schema — no markdown fences, no commentary.",
      "Ground all numbers realistically in atmospheric chemistry and household exposure science.",
    ].join(" ");

    const prompt = `Generate a personalized daily clean-air routine and 3 sustainable low-emission swaps as strict JSON.

HOUSEHOLD PROFILE:
- Members: ${profile.totalMembers}
- Sensitive groups: ${sensitiveList}
- Primary commute: ${COMMUTE_MODE_LABELS[profile.commuteMode]}
- Dwelling: ${profile.dwellingType}, cooking fuel: ${profile.cookingFuel}
- Owns air purifier: ${profile.ownsAirPurifier}, cross-ventilation access: ${profile.hasCrossVentilation}
- Budget preference: ${BUDGET_LABELS[profile.budgetPreference]}

LIVE AIR QUALITY TELEMETRY:
- Location: ${airQuality.locationName}
- AQI: ${airQuality.aqi}, PM2.5: ${airQuality.pm25} µg/m³, PM10: ${airQuality.pm10} µg/m³
- Wind: ${airQuality.windKmh} km/h, Thermal inversion risk: ${airQuality.inversionRisk}
- Best ventilation window: ${airQuality.bestWindow.startHour}-${airQuality.bestWindow.endHour} (avg ${airQuality.bestWindow.avgPm25} µg/m³)
- Peak smog lockdown zones: ${JSON.stringify(airQuality.lockdownZones)}

REQUIRED JSON SCHEMA:
{
  "executiveSummary": "2-sentence urgent, empathetic summary for today referencing location, AQI/PM2.5, and family risks.",
  "timeBlocks": [
    {
      "id": "early-morning" | "midday-commute" | "evening" | "night",
      "periodLabel": "Early Morning" | "Midday / Commute" | "Evening" | "Night",
      "timeRange": "HH:MM – HH:MM",
      "statusTag": "short 2-4 word tag like Keep Windows Sealed, Safe 45-Min Airing Window, N95 Mandatory, HEPA Sleep Mode",
      "riskLevel": "low" | "moderate" | "high" | "critical",
      "headline": "concise 1-line guidance",
      "actions": ["specific tailored action 1", "specific tailored action 2"]
    }
  ],
  "lowEmissionSwaps": [
    {
      "id": "swap-1" | "swap-2" | "swap-3",
      "category": "short category label",
      "currentHabit": "what the household normally does",
      "sustainableAlternative": "specific swap for today",
      "directImpactMetrics": {
        "co2SavedKg": number (0.2 to 10),
        "pm25AvoidedGrams": number (0.5 to 30),
        "personalExposureReductionPercent": integer (5 to 45)
      },
      "whyItMatters": "crisp 1-2 sentence scientific cause-and-effect explanation (e.g. thermal inversion, cold-start emissions, indoor NO2/PM2.5 trapping)"
    }
  ]
}
Ensure timeBlocks has all 4 ids in chronological order and lowEmissionSwaps has exactly 3 items.`;

    const aiResult = await generateWithModelFallback({
      contents: prompt,
      systemInstruction,
      responseMimeType: "application/json",
      temperature: 0.35,
    });

    if (!aiResult) {
      return NextResponse.json(fallback);
    }

    try {
      const cleaned = aiResult.text
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      const parsedJson: unknown = JSON.parse(cleaned);
      const validated = GeminiRoutinePayloadSchema.safeParse(parsedJson);

      if (!validated.success) {
        console.warn(
          "Gemini routine JSON failed Zod validation, returning fallback:",
          validated.error.issues
        );
        return NextResponse.json(fallback);
      }

      const plan: DailyRoutinePlan = {
        ...validated.data,
        source: "gemini",
        model: aiResult.model,
        generatedAt: new Date().toISOString(),
      };

      return NextResponse.json(plan);
    } catch (err) {
      console.warn("Failed to parse Gemini routine JSON:", err);
      return NextResponse.json(fallback);
    }
  } catch (error) {
    console.error("Unexpected routine route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
