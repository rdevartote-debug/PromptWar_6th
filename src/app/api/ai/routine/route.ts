import { NextResponse } from "next/server";
import type { z } from "zod";
import { getAqiTierTheme } from "@/lib/calculations";
import { buildAiCacheKey, geminiRoutineCache } from "@/lib/cache";
import { generateWithModelFallback, isGeminiConfigured } from "@/lib/gemini";
import {
  BUDGET_LABELS,
  COMMUTE_MODE_LABELS,
  SENSITIVE_GROUP_OPTIONS,
} from "@/lib/profile";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/rate-limit";
import {
  GeminiRoutinePayloadSchema,
  PROMPT_INJECTION_GUARD,
  RoutineRequestSchema,
  sanitizePromptText,
  wrapUntrustedData,
} from "@/lib/schemas";
import type { DailyRoutinePlan } from "@/lib/types";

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
    ? `${airQuality.locationName} has heavy winter smog today (AQI ${airQuality.aqi}) because cold, still air is trapping smoke close to street level for ${sensitiveLabel}. Keep doors and windows shut until ${bestWindow.startHour}–${bestWindow.endHour}, and wear a tight N95 mask on any ${commuteText} trip.`
    : `${airQuality.locationName} has ${tier.label.toLowerCase()} haze today (AQI ${airQuality.aqi}) with ${airQuality.windKmh} km/h winds. Protect ${sensitiveLabel} during the busy morning rush and open windows only during ${bestWindow.startHour}–${bestWindow.endHour}.`;

  const commuteAction =
    profile.commuteMode === "car"
      ? "Keep car windows rolled up and turn on the cabin 'recirculate air' button so traffic smoke stays out."
      : profile.commuteMode === "two-wheeler" || profile.commuteMode === "walk-cycle"
        ? "Wear a snug N95 mask and glasses on your ride, and stop a little back from bus exhaust pipes at red lights."
        : profile.commuteMode === "public-transit"
          ? "Wear a tight N95 mask on open platforms and walks, and pick closed AC metro cars when you can."
          : "Keep front and balcony doors shut during morning rush hour and save errands for midday.";

  const cookingSwap =
    profile.cookingFuel === "biomass"
      ? {
          id: "swap-cooking",
          category: "Cleaner Cooking",
          currentHabit: "Cooking dinner indoors on wood or biomass",
          sustainableAlternative:
            "Boil water and cook quick meals on an electric kettle, induction, or vented LPG",
          directImpactMetrics: {
            co2SavedKg: 2.8,
            pm25AvoidedGrams: 18.4,
            personalExposureReductionPercent: 34,
          },
          whyItMatters:
            "Wood and biomass smoke fills closed winter rooms fast. Switching to electric or vented cooking keeps thick soot out of your family's lungs.",
        }
      : {
          id: "swap-cooking",
          category: "Kitchen Smoke Control",
          currentHabit: "Frying or making tadka on LPG with the kitchen closed and fan off",
          sustainableAlternative:
            "Turn on the exhaust fan, cover pans with a lid, or use a pressure cooker while cooking dinner",
          directImpactMetrics: {
            co2SavedKg: 0.9,
            pm25AvoidedGrams: 3.6,
            personalExposureReductionPercent: 18,
          },
          whyItMatters:
            "Gas flames and hot oil release fumes and tiny grease droplets. When outside windows are shut, an exhaust fan stops that smoke from spreading to bedrooms.",
        };

  const commuteSwap =
    profile.commuteMode === "car"
      ? {
          id: "swap-commute",
          category: "Smarter Trips",
          currentHabit: "Taking separate short solo car rides under 5 km",
          sustainableAlternative:
            "Share a 7:30 AM school carpool or combine all errands into one afternoon trip",
          directImpactMetrics: {
            co2SavedKg: 3.2,
            pm25AvoidedGrams: 4.8,
            personalExposureReductionPercent: 22,
          },
          whyItMatters:
            "Cold car engines produce the dirtiest exhaust in the first 3 minutes. Combining trips cuts thick street smoke right where kids walk.",
        }
      : {
          id: "swap-commute",
          category: "Safer Timing",
          currentHabit: "Running errands or riding along busy roads at 8:00 AM",
          sustainableAlternative:
            "Move flexible errands to midday (12:30–16:00) or take enclosed metro transit",
          directImpactMetrics: {
            co2SavedKg: 1.6,
            pm25AvoidedGrams: 2.9,
            personalExposureReductionPercent: 28,
          },
          whyItMatters:
            "Cold morning air holds traffic smoke right at breathing height. Waiting until afternoon sunshine lifts the haze cuts the smoke you breathe nearly in half.",
        };

  const energySwap = {
    id: "swap-dust-energy",
    category: "Dust-Free Cleaning & Errands",
    currentHabit: "Sweeping with a dry broom and ordering separate afternoon deliveries",
    sustainableAlternative:
      "Do wet mopping instead of dry sweeping, and combine evening groceries into one order",
    directImpactMetrics: {
      co2SavedKg: 1.1,
      pm25AvoidedGrams: 2.4,
      personalExposureReductionPercent: 14,
    },
    whyItMatters:
      "Dry brooms kick settled smog dust right back into the air you breathe, while combining errands means fewer delivery scooters idling on your street.",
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
        statusTag: isSevere ? "Keep Windows Sealed" : "Skip Morning Walks",
        riskLevel: isSevere ? "critical" : isModerateOrWorse ? "high" : "moderate",
        headline: isSevere
          ? "Cold morning air traps thick smog low—keep kids and elders indoors"
          : "Morning rush and cool air make street smoke heavier",
        actions: [
          `Skip morning park walks; before the 7:30 AM school run, keep ${sensitiveLabel} indoors until it's time to leave.`,
          profile.ownsAirPurifier
            ? "Run your bedroom air purifier on High and keep exterior doors closed."
            : "Place a rolled damp towel along the bottom gap of your main door and do wet mopping instead of dry sweeping.",
        ],
        directImpact: {
          personalHealth:
            "Avoids breathing peak morning smog trapped near street level (~30% less morning exposure).",
          environmental:
            "Skipping early solo car warm-ups avoids dirty cold-start tailpipe smoke.",
        },
      },
      {
        id: "midday-commute",
        periodLabel: "Midday / Commute",
        timeRange: `${bestWindow.startHour} – ${bestWindow.endHour}`,
        statusTag: isSevere
          ? "Short 30-Min Window"
          : "Best Time to Open Windows",
        riskLevel: airQuality.pm25 > 180 ? "high" : "moderate",
        headline: `Afternoon warmth lifts the haze (lowest smog around ${bestWindow.avgPm25} µg/m³)`,
        actions: [
          profile.hasCrossVentilation
            ? `Open opposite windows for 20–30 minutes between ${bestWindow.startHour} and ${bestWindow.endHour} to let fresh air through, then shut them.`
            : "Run kitchen or bathroom exhaust fans briefly at midday to clear out stuffy indoor air.",
          commuteAction,
        ],
        directImpact: {
          personalHealth:
            "Refreshes indoor oxygen when outside haze is at its lowest point of the day.",
          environmental:
            "Using natural cross-breeze or shared midday errands cuts energy and vehicle emissions.",
        },
      },
      {
        id: "evening",
        periodLabel: "Evening",
        timeRange: "17:30 – 21:00",
        statusTag: isModerateOrWorse ? "N95 Mandatory" : "Watch Evening Haze",
        riskLevel: isSevere ? "critical" : isModerateOrWorse ? "high" : "moderate",
        headline:
          "Cool air returns after sunset and traps evening traffic smoke",
        actions: [
          "Shut all windows by 5:30 PM before cold night air settles back down.",
          `While cooking dinner or tadka on ${profile.cookingFuel.toUpperCase()}, switch on the exhaust fan and keep pot lids on.`,
        ],
        directImpact: {
          personalHealth:
            "Keeps evening traffic smog and dinner cooking fumes from filling bedrooms.",
          environmental:
            "Cooking with pot lids cuts fuel use (~15%) and reduces indoor gas/wood smoke.",
        },
      },
      {
        id: "night",
        periodLabel: "Night",
        timeRange: "21:30 – 05:30",
        statusTag: profile.ownsAirPurifier
          ? "HEPA Sleep Mode"
          : "Bedroom Airlock",
        riskLevel: isSevere ? "critical" : "moderate",
        headline: `Protect your family's 8-hour sleep (${BUDGET_LABELS[profile.budgetPreference]})`,
        actions: [
          profile.ownsAirPurifier
            ? "Keep bedroom doors closed and run your air purifier all night on Medium or Sleep mode."
            : "Close bedroom doors, keep ceiling fans on low so settled dust doesn't stir up, and drink plenty of water.",
          "Keep asthma inhalers by the bedside and check on kids and seniors before turning in.",
        ],
        directImpact: {
          personalHealth:
            "Protects lungs for 8 straight hours when stagnant cold air holds outside smog highest.",
          environmental:
            "Running purifiers in one shared closed bedroom uses less electricity than cooling/filtering a whole home.",
        },
      },
    ],
    lowEmissionSwaps: [commuteSwap, cookingSwap, energySwap],
    source: "demo-fallback",
    generatedAt: new Date().toISOString(),
  };
}

/**
 * POST /api/ai/routine
 * Generates a 4-block chronological smog routine and 3 explainable low-emission swaps
 * tailored to the household profile and hourly smog curve.
 */
export async function POST(request: Request) {
  const rateLimit = checkRateLimit(request, { namespace: "ai-routine" });
  if (!rateLimit.allowed) {
    return buildRateLimitResponse(rateLimit);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = RoutineRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid routine request payload." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  try {
    const tier = getAqiTierTheme(input.airQuality.aqi, input.airQuality.pm25);
    const cacheKey = buildAiCacheKey({
      namespace: "routine",
      city: input.airQuality.locationName,
      aqiTier: tier.severity,
      familyProfile: input.profile,
    });

    const cachedPlan = geminiRoutineCache.get(cacheKey);
    if (cachedPlan) {
      return NextResponse.json(cachedPlan, {
        headers: { "X-Vayuguard-Cache": "HIT" },
      });
    }

    const fallback = buildDeterministicFallback(input);

    if (!isGeminiConfigured()) {
      return NextResponse.json(fallback, {
        headers: { "X-Vayuguard-Cache": "MISS" },
      });
    }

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
        return NextResponse.json(fallback);
      }

      const plan: DailyRoutinePlan = {
        ...validated.data,
        source: "gemini",
        model: aiResult.model,
        generatedAt: new Date().toISOString(),
      };

      geminiRoutineCache.set(cacheKey, plan);
      return NextResponse.json(plan, {
        headers: { "X-Vayuguard-Cache": "MISS" },
      });
    } catch (err) {
      console.error("Failed to parse Gemini routine JSON:", err);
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
