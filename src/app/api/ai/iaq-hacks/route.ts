import { NextResponse } from "next/server";
import { generateStructuredAI } from "@/lib/ai-runner";
import { jsonResponse, validateJsonBody, withRateLimit } from "@/lib/api-utils";
import { getAqiTierTheme } from "@/lib/calculations";
import { buildAiCacheKey, geminiIaqCache } from "@/lib/cache";
import { buildIaqFallback } from "@/lib/fallbacks";
import { BUDGET_LABELS, COMMUTE_MODE_LABELS } from "@/lib/profile";
import {
  GeminiIaqPayloadSchema,
  IaqRequestSchema,
  PROMPT_INJECTION_GUARD,
  wrapUntrustedData,
} from "@/lib/schemas";
import type { IaqHacksResponse } from "@/lib/types";

/**
 * POST /api/ai/iaq-hacks
 * Generates 8 room-by-room indoor air hacks tailored to home environment,
 * budget tier, cooking fuel, and outdoor winter smog conditions.
 */
export async function POST(request: Request) {
  const rateLimit = withRateLimit(request, "ai-iaq-hacks");
  if (rateLimit instanceof NextResponse) return rateLimit;

  const validatedBody = await validateJsonBody(
    request,
    IaqRequestSchema,
    "Invalid IAQ hacks request payload."
  );
  if (validatedBody instanceof NextResponse) return validatedBody;

  const input = validatedBody.data;
  try {
    const tier = getAqiTierTheme(input.airQuality.aqi, input.airQuality.pm25);
    const cacheKey = buildAiCacheKey({
      namespace: "iaq",
      city: input.airQuality.locationName,
      aqiTier: tier.severity,
      familyProfile: input.profile,
    });

    const { profile, airQuality } = input;
    const systemInstruction = [
      "You are VayuGuard AI's practical home-air helper for everyday families.",
      PROMPT_INJECTION_GUARD,
      "Return ONLY valid raw JSON matching the exact schema — no markdown fences, no prose outside JSON.",
      "TONE & CLARITY RULES:",
      "1. Write at an 8th-grade reading level. Never use heavy jargon like 'particulate resuspension', 'infiltration rate', or 'stack-effect' in titles or steps. If mentioning a science idea, explain it in one simple sentence.",
      "2. Use concrete home examples: 'Do wet mopping instead of dry sweeping so dust doesn't fly back into the air', 'Place a rolled damp towel along the bottom gap of your main door', 'Turn on the exhaust fan and cover pans while cooking dinner/tadka'.",
      "3. Action-first structure: tell the user WHAT to do, HOW to do it, and WHY it helps in 1-2 short sentences.",
      "4. Never recommend ineffective myths like houseplants for clearing severe smog.",
    ].join(" ");

    const sensitiveText =
      profile.sensitiveGroups && profile.sensitiveGroups.length > 0
        ? profile.sensitiveGroups.join(", ")
        : "none";
    const commuteText = profile.commuteMode
      ? COMMUTE_MODE_LABELS[profile.commuteMode]
      : "mixed urban commute";
    const safeCityTag = wrapUntrustedData(
      "untrusted_city",
      airQuality.locationName,
      100
    );

    const prompt = `Generate 8 tailored indoor air quality (IAQ) hacks (2 per room across "Living Room", "Kitchen", "Bedroom", "Entryway") as strict JSON.

HOME & FAMILY PROFILE:
- Sensitive family members: ${sensitiveText} (Members: ${profile.totalMembers ?? 4})
- Commute mode: ${commuteText} (affects tracked road dust and coats at entryway)
- Owns Air Purifier: ${profile.ownsAirPurifier}
- Cooking Fuel: ${profile.cookingFuel}
- Dwelling Type: ${profile.dwellingType}
- Cross-Ventilation Access: ${profile.hasCrossVentilation}
- Budget Preference: ${BUDGET_LABELS[profile.budgetPreference]}

OUTDOOR AIR & WINTER SMOG DYNAMICS:
- Location: ${safeCityTag}
- AQI: ${airQuality.aqi}, PM2.5: ${airQuality.pm25} µg/m³, PM10: ${airQuality.pm10} µg/m³
- Wind: ${airQuality.windKmh ?? 5} km/h, Stagnant cold-air / thermal inversion risk: ${airQuality.inversionRisk ?? "High"} (trapping biomass & tailpipe PM2.5 close to ground level)

REQUIREMENTS:
- Include a mix of "Zero-Cost", "Low-Cost DIY", and "Upgrade" hacks.
- ${!profile.ownsAirPurifier ? "MUST include clear DIY Corsi-Rosenthal box filter instructions (box fan + MERV-13/HEPA panels + tape) since the user does not own a commercial purifier." : "Include purifier placement & pre-filter maintenance optimization."}
- Include wet-mopping instead of dry sweeping, exhaust fan + lid cooking for ${profile.cookingFuel}, and towel/foam draft stoppers.
- Required JSON shape:
{
  "summary": "1-2 sentence tailored plain-English overview for this home, location, and AQI",
  "hacks": [
    {
      "id": "unique-kebab-id",
      "room": "Living Room" | "Kitchen" | "Bedroom" | "Entryway",
      "title": "Actionable hack title",
      "difficulty": "Zero-Cost" | "Low-Cost DIY" | "Upgrade",
      "estimatedCost": "e.g. ₹0 / $0 or Under ₹1,500",
      "stepByStep": ["Step 1...", "Step 2...", "Optional Step 3..."],
      "targetPollutant": "Plain-English pollutant reduced e.g. Fine Smoke (PM2.5), Cooking Fumes (NO₂), Settled Floor Dust",
      "indoorReductionPercent": integer between 8 and 50,
      "impactExplanation": "Plain-English personal health benefit (how it cuts smog breathed indoors)",
      "environmentalBenefit": "Plain-English environmental impact (emissions, energy, or fuel waste avoided)"
    }
  ]
}`;

    const { result, cacheHit } = await generateStructuredAI({
      cacheKey,
      prompt,
      systemInstruction,
      outputSchema: GeminiIaqPayloadSchema,
      fallback: buildIaqFallback(input),
      cacheStore: geminiIaqCache,
      mapResult: (parsed, model): IaqHacksResponse => ({
        summary: parsed.summary,
        infiltrationBaselinePercent: 65,
        hacks: parsed.hacks,
        source: "gemini",
        model,
        generatedAt: new Date().toISOString(),
      }),
    });

    return jsonResponse(result, {
      headers: { "X-Vayuguard-Cache": cacheHit ? "HIT" : "MISS" },
    });
  } catch (error) {
    console.error("Unexpected iaq-hacks route error:", error);
    return jsonResponse({ error: "Internal server error" }, { status: 500 });
  }
}
