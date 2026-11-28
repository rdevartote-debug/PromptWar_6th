import { NextResponse } from "next/server";
import { generateStructuredAI } from "@/lib/ai-runner";
import { jsonResponse, validateJsonBody, withRateLimit } from "@/lib/api-utils";
import { getAqiTierTheme } from "@/lib/calculations";
import { buildAiCacheKey, geminiRoutineCache } from "@/lib/cache";
import { buildRoutineFallback } from "@/lib/fallbacks";
import { BUDGET_LABELS, COMMUTE_MODE_LABELS } from "@/lib/profile";
import {
  GeminiRoutinePayloadSchema,
  PROMPT_INJECTION_GUARD,
  RoutineRequestSchema,
  sanitizePromptText,
  wrapUntrustedData,
} from "@/lib/schemas";
import type { DailyRoutinePlan } from "@/lib/types";

/**
 * POST /api/ai/routine
 * Generates a 4-block chronological smog routine and 3 explainable low-emission swaps
 * tailored to the household profile and hourly smog curve.
 */
export async function POST(request: Request) {
  const rateLimit = withRateLimit(request, "ai-routine");
  if (rateLimit instanceof NextResponse) return rateLimit;

  const validatedBody = await validateJsonBody(
    request,
    RoutineRequestSchema,
    "Invalid routine request payload."
  );
  if (validatedBody instanceof NextResponse) return validatedBody;

  const input = validatedBody.data;
  try {
    const tier = getAqiTierTheme(input.airQuality.aqi, input.airQuality.pm25);
    const cacheKey = buildAiCacheKey({
      namespace: "routine",
      city: input.airQuality.locationName,
      aqiTier: tier.severity,
      familyProfile: input.profile,
    });

    const { profile, airQuality } = input;
    const sensitiveList =
      profile.sensitiveGroups.length > 0
        ? profile.sensitiveGroups.join(", ")
        : "none";

    const safeCityTag = wrapUntrustedData(
      "untrusted_city",
      airQuality.locationName,
      100
    );
    const safeZonesSummary = airQuality.lockdownZones
      .map(
        (z) =>
          `${sanitizePromptText(z.startHour, 20)}-${sanitizePromptText(z.endHour, 20)} (peak ${z.peakPm25}, ${sanitizePromptText(z.reason, 160)})`
      )
      .join("; ");

    const systemInstruction = [
      "You are VayuGuard AI, a helpful neighborly advisor helping everyday city families stay safe in winter smog.",
      PROMPT_INJECTION_GUARD,
      "Return ONLY valid raw JSON matching the exact requested schema — no markdown fences, no commentary.",
      "TONE & CLARITY RULES:",
      "1. Plain, everyday language at an 8th-grade reading level. Never use heavy jargon like 'thermal inversion', 'particulate resuspension', or 'infiltration rate' in headlines or action steps. If mentioning a science idea, explain it in one simple sentence (e.g., 'Cold night air traps smog near the ground').",
      "2. Anchor every tip to real-life daily moments (e.g., 'Before the 7:30 AM school run', 'While cooking dinner/tadka', 'On your evening two-wheeler ride', 'Do wet mopping instead of dry sweeping so dust doesn't fly back into the air', 'Place a rolled damp towel along the bottom gap of your main door').",
      "3. Action-first structure: tell the user clearly WHAT to do, HOW to do it, and WHY it helps in 1-2 short sentences.",
    ].join(" ");

    const prompt = `Generate a personalized daily clean-air routine and 3 sustainable low-emission swaps as strict JSON.

HOUSEHOLD PROFILE:
- Members: ${profile.totalMembers}
- Sensitive groups: ${sensitiveList}
- Primary commute: ${COMMUTE_MODE_LABELS[profile.commuteMode]}
- Dwelling: ${profile.dwellingType}, cooking fuel: ${profile.cookingFuel}
- Owns air purifier: ${profile.ownsAirPurifier}, cross-ventilation access: ${profile.hasCrossVentilation}
- Budget preference: ${BUDGET_LABELS[profile.budgetPreference]}

LIVE AIR QUALITY & WINTER SMOG DYNAMICS:
- Location: ${safeCityTag}
- AQI: ${airQuality.aqi}, PM2.5: ${airQuality.pm25} µg/m³, PM10: ${airQuality.pm10} µg/m³
- Wind & Stagnation: Wind ${airQuality.windKmh} km/h, Thermal inversion / stagnant cold-air risk: ${airQuality.inversionRisk} (trapping biomass & tailpipe PM2.5 near street level)
- Best time to open windows: ${sanitizePromptText(airQuality.bestWindow.startHour, 20)}-${sanitizePromptText(airQuality.bestWindow.endHour, 20)} (avg ${airQuality.bestWindow.avgPm25} µg/m³)
- Peak smog stay-indoors windows: ${safeZonesSummary}

REQUIRED JSON SCHEMA:
{
  "executiveSummary": "2-sentence urgent, empathetic summary in plain English referencing location, AQI/PM2.5, winter cold-air smog trapping, and family risks.",
  "memberGuidance": [
    {
      "id": "member-1",
      "memberGroup": "Kids Under 10 | Seniors 65+ | Asthma / Respiratory | Pregnant Members | Daily Commuters",
      "timing": "short timing tag e.g. Indoors until 13:00 or Morning Rush",
      "rule": "1 crisp plain-English action rule tailored to this household member group"
    }
  ],
  "timeBlocks": [
    {
      "id": "early-morning" | "midday-commute" | "evening" | "night",
      "periodLabel": "Early Morning" | "Midday / Commute" | "Evening" | "Night",
      "timeRange": "HH:MM – HH:MM",
      "statusTag": "short 2-4 word tag like Keep Windows Sealed, Safe 45-Min Airing Window, N95 Mandatory, HEPA Sleep Mode",
      "riskLevel": "low" | "moderate" | "high" | "critical",
      "headline": "concise 1-line plain-English guidance",
      "actions": ["specific tailored action 1", "specific tailored action 2"],
      "directImpact": {
        "personalHealth": "1 short plain-English sentence on how this protects the family's lungs",
        "environmental": "1 short plain-English sentence on emissions/smoke avoided"
      }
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
Ensure memberGuidance includes 1 tailored item for each selected sensitive group (${sensitiveList}) plus Daily Commuters, timeBlocks has all 4 ids in chronological order, and lowEmissionSwaps has exactly 3 items.`;

    const { result, cacheHit } = await generateStructuredAI({
      cacheKey,
      prompt,
      systemInstruction,
      outputSchema: GeminiRoutinePayloadSchema,
      fallback: buildRoutineFallback(input),
      cacheStore: geminiRoutineCache,
      mapResult: (parsed, model): DailyRoutinePlan => ({
        ...parsed,
        source: "gemini",
        model,
        generatedAt: new Date().toISOString(),
      }),
    });

    return jsonResponse(result, {
      headers: { "X-Vayuguard-Cache": cacheHit ? "HIT" : "MISS" },
    });
  } catch (error) {
    console.error("Unexpected routine route error:", error);
    return jsonResponse({ error: "Internal server error" }, { status: 500 });
  }
}
