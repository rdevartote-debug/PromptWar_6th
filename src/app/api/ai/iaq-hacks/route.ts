import { NextResponse } from "next/server";
import type { z } from "zod";
import { getAqiTierTheme } from "@/lib/calculations";
import { buildAiCacheKey, geminiIaqCache } from "@/lib/cache";
import { generateWithModelFallback, isGeminiConfigured } from "@/lib/gemini";
import { BUDGET_LABELS, COMMUTE_MODE_LABELS } from "@/lib/profile";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/rate-limit";
import {
  GeminiIaqPayloadSchema,
  IaqRequestSchema,
  PROMPT_INJECTION_GUARD,
  wrapUntrustedData,
} from "@/lib/schemas";
import type { IaqHack, IaqHacksResponse } from "@/lib/types";

function buildDeterministicIaqFallback(
  input: z.infer<typeof IaqRequestSchema>
): IaqHacksResponse {
  const { profile, airQuality } = input;

  const hacks: IaqHack[] = [
    {
      id: "hack-living-seal",
      room: "Living Room",
      title: "Block Door & Window Gaps with Rolled Damp Towels",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Roll up a damp cotton towel and press it firmly along the bottom gap of your balcony and main doors.",
        "Pull heavy curtains shut over single-pane windows before sunset to block chilly drafts.",
      ],
      targetPollutant: "Outside Smog Leaking In",
      indoorReductionPercent: 18,
      impactExplanation:
        "Stops outdoor smog from sneaking under door and window cracks (~18% cleaner room air).",
      environmentalBenefit:
        "Keeps indoor heat inside too, cutting winter room-heater electricity or fuel use.",
    },
    profile.ownsAirPurifier
      ? {
        id: "hack-living-hepa",
        room: "Living Room",
        title: "Clean Purifier Mesh & Run It with Doors Shut",
        difficulty: "Zero-Cost",
        estimatedCost: "₹0 / $0",
        stepByStep: [
          "Wipe or vacuum the outer mesh screen once a week so clogged dust doesn't slow down airflow.",
          "Pull the purifier 1 foot away from the wall, shut the living room door, and run it on Medium or High.",
        ],
        targetPollutant: "Fine Smoke & Dust (PM2.5)",
        indoorReductionPercent: 45,
        impactExplanation:
          "Keeps air flowing fast through the filter so it traps up to ~45% of fine smoke particles inside your closed room.",
        environmentalBenefit:
          "Clean pre-filters stop the fan motor from straining, cutting electricity draw and extending HEPA cartridge life.",
      }
      : {
        id: "hack-living-corsi",
        room: "Living Room",
        title: "Make a Low-Cost Box-Fan Air Cleaner",
        difficulty: "Low-Cost DIY",
        estimatedCost: "Under ₹1,500",
        stepByStep: [
          "Tape a standard square box fan (pointing up) onto 4 replacement MERV-13 or HEPA filter panels shaped like a cube.",
          "Seal every cardboard and edge gap with wide tape so all room air gets pulled right through the filters.",
          "Run it on medium speed in the evening with living room doors closed.",
        ],
        targetPollutant: "Fine Smoke & Soot (PM2.5)",
        indoorReductionPercent: 48,
        impactExplanation:
          "Pushes room air through real filter paper just like expensive purifiers, cutting indoor smoke by ~48% on a tight budget.",
        environmentalBenefit:
          "Uses an ordinary box fan and less plastic/shipping waste than buying multiple imported appliances.",
      },
    {
      id: "hack-kitchen-exhaust",
      room: "Kitchen",
      title:
        profile.cookingFuel === "biomass"
          ? "Use Exhaust Fan & Electric Kettle While Cooking"
          : "Run Exhaust Fan & Cover Pots While Cooking Dinner/Tadka",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Turn on your kitchen chimney or exhaust fan 5 minutes before lighting the stove, and leave it on 15 minutes after.",
        "Put a tight lid on boiling or simmering pots, and use a pressure cooker instead of open frying when possible.",
      ],
      targetPollutant: "Cooking Fumes (NO₂) & Oil Smoke",
      indoorReductionPercent: 22,
      impactExplanation:
        "Pulls gas fumes and frying smoke straight outside before they drift into your living room and bedrooms (~22% drop).",
      environmentalBenefit:
        "Covered pots and pressure cooking cook faster and cut LPG/biomass gas burned by ~15–20%.",
    },
    {
      id: "hack-kitchen-induction",
      room: "Kitchen",
      title: "Boil Water & Simmer Dal on Electric Kettle or Induction",
      difficulty: "Upgrade",
      estimatedCost: "₹2,000–₹3,500",
      stepByStep: [
        "Use an electric kettle for morning chai/water and an induction cooktop for slow simmering instead of an open flame.",
        "Keep the kitchen door shut while cooking dinner so fumes stay contained.",
      ],
      targetPollutant: "Gas Fumes (NO₂) & Smoke",
      indoorReductionPercent: 16,
      impactExplanation:
        "Removes open-flame fumes that get trapped indoors when winter windows are shut (~16% cleaner home air).",
      environmentalBenefit:
        "Eliminates direct combustion of fossil LPG or wood fuel indoors, lowering household CO₂ and soot.",
    },
    {
      id: "hack-bedroom-mop",
      room: "Bedroom",
      title: "Do Wet Mopping Instead of Dry Sweeping",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Swap dry brooms and feather dusters for a damp mop every morning so dust doesn't fly back into the air.",
        "Wipe window sills, bedframes, and fan blades with a wet cloth twice a week.",
      ],
      targetPollutant: "Settled Floor Dust (PM10/PM2.5)",
      indoorReductionPercent: 15,
      impactExplanation:
        "Dry brooms kick toxic smog dust right back up to where kids and elders breathe; wet mopping traps it cleanly (~15% drop).",
      environmentalBenefit:
        "Requires zero electricity or disposable filter cartridges while removing settled street soot permanently.",
    },
    {
      id: "hack-bedroom-hepa",
      room: "Bedroom",
      title: "Turn One Bedroom into a Clean-Air Sleep Room",
      difficulty: profile.ownsAirPurifier ? "Zero-Cost" : "Upgrade",
      estimatedCost: profile.ownsAirPurifier ? "₹0 / $0" : "₹6,500–₹11,000",
      stepByStep: [
        "Set your purifier near the bed (not hidden behind curtains) and shut the bedroom door by 6:00 PM.",
        "Stick cheap foam tape along the bedroom door frame so clean air stays inside all night.",
      ],
      targetPollutant: "Nighttime Smog (PM2.5)",
      indoorReductionPercent: 42,
      impactExplanation:
        "Gives kids and seniors 8 hours of much cleaner air while cold night air traps heavy smog outside (~42% cleaner).",
      environmentalBenefit:
        "Filtering one closed sleeping room uses ~60% less energy than running multiple units across an open flat.",
    },
    {
      id: "hack-entryway-airlock",
      room: "Entryway",
      title: "Leave Shoes & Winter Coats at the Front Door",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Keep a damp doormat by the entrance and take off outdoor shoes right at the door.",
        "Hang outdoor jackets and scarves on a hook in the hallway instead of tossing them on bedroom beds.",
      ],
      targetPollutant: "Street Dust & Soot Tracked Indoors",
      indoorReductionPercent: 10,
      impactExplanation:
        "Stops street soot and heavy road dust clinging to shoe soles and wool coats from spreading onto carpets and pillows (~10% drop).",
      environmentalBenefit:
        "Cuts repeated vacuuming, laundry water, and indoor detergent use by keeping heavy street grime at the door.",
    },
    {
      id: "hack-entryway-weatherstrip",
      room: "Entryway",
      title: "Stick a Rubber Sweep & Foam Strip on the Main Door",
      difficulty: "Low-Cost DIY",
      estimatedCost: "Under ₹450",
      stepByStep: [
        "Wipe the bottom of your main front door and press on a peel-and-stick rubber door sweep.",
        "Run cheap self-adhesive foam tape along the top and side frame where daylight peeks through.",
      ],
      targetPollutant: "Hallway & Stairwell Smog Drafts",
      indoorReductionPercent: 14,
      impactExplanation:
        "Blocks smoky stairwell drafts from blowing straight into your apartment all day and night (~14% cleaner indoor air).",
      environmentalBenefit:
        "Sealing drafts keeps rooms warmer naturally, reducing winter space-heater electricity demand.",
    },
  ];

  return {
    summary: `Tailored for ${airQuality.locationName} (PM2.5 ${airQuality.pm25} µg/m³) and your ${BUDGET_LABELS[profile.budgetPreference]} home (${profile.ownsAirPurifier ? "air purifier owned" : "no purifier yet"}, ${profile.cookingFuel.toUpperCase()} stove).`,
    infiltrationBaselinePercent: 65,
    hacks,
    source: "demo-fallback",
    generatedAt: new Date().toISOString(),
  };
}

/**
 * POST /api/ai/iaq-hacks
 * Generates 8 room-by-room indoor air hacks tailored to home environment,
 * budget tier, cooking fuel, and outdoor winter smog conditions.
 */
export async function POST(request: Request) {
  const rateLimit = checkRateLimit(request, { namespace: "ai-iaq-hacks" });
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

  const parsed = IaqRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid IAQ hacks request payload." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  try {
    const tier = getAqiTierTheme(input.airQuality.aqi, input.airQuality.pm25);
    const cacheKey = buildAiCacheKey({
      namespace: "iaq",
      city: input.airQuality.locationName,
      aqiTier: tier.severity,
      familyProfile: input.profile,
    });

    const cachedIaq = geminiIaqCache.get(cacheKey);
    if (cachedIaq) {
      return NextResponse.json(cachedIaq, {
        headers: { "X-Vayuguard-Cache": "HIT" },
      });
    }

    const fallback = buildDeterministicIaqFallback(input);

    if (!isGeminiConfigured()) {
      return NextResponse.json(fallback, {
        headers: { "X-Vayuguard-Cache": "MISS" },
      });
    }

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
      const validated = GeminiIaqPayloadSchema.safeParse(parsedJson);

      if (!validated.success) {
        return NextResponse.json(fallback);
      }

      const responsePayload: IaqHacksResponse = {
        summary: validated.data.summary,
        infiltrationBaselinePercent: 65,
        hacks: validated.data.hacks,
        source: "gemini",
        model: aiResult.model,
        generatedAt: new Date().toISOString(),
      };

      geminiIaqCache.set(cacheKey, responsePayload);
      return NextResponse.json(responsePayload, {
        headers: { "X-Vayuguard-Cache": "MISS" },
      });
    } catch (err) {
      console.error("Failed to parse Gemini IAQ hacks JSON:", err);
      return NextResponse.json(fallback);
    }
  } catch (error) {
    console.error("Unexpected iaq-hacks route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
