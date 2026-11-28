import { NextResponse } from "next/server";
import type { z } from "zod";
import { getAqiTierTheme } from "@/lib/calculations";
import { generateWithModelFallback, isGeminiConfigured } from "@/lib/gemini";
import { BUDGET_LABELS, COMMUTE_MODE_LABELS } from "@/lib/profile";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/rate-limit";
import {
  CommunityBriefRequestSchema,
  GeminiBriefSchema,
  PROMPT_INJECTION_GUARD,
  sanitizePromptText,
  wrapUntrustedData,
} from "@/lib/schemas";
import type { CommunityBriefResponse } from "@/lib/types";

function buildDeterministicBrief(
  input: z.infer<typeof CommunityBriefRequestSchema>
): CommunityBriefResponse {
  const { airQuality, participatingHouseholds, audience, activePledges } =
    input;
  const tier = getAqiTierTheme(airQuality.aqi, airQuality.pm25);
  const isSevere = airQuality.pm25 > 120;
  const co2Tons = ((participatingHouseholds * 4.2 * 7) / 1000).toFixed(1);
  const carsOffRoad = Math.round(participatingHouseholds * 0.65);

  const pledgeLine =
    activePledges && activePledges.length > 0
      ? `Active drives: ${activePledges.slice(0, 3).join(", ")}.`
      : "Active drives: School-Run Carpool Pods & Zero Waste-Burning Watch.";

  const whatsappNotice = [
    `*VAYUGUARD NEIGHBORHOOD AIR UPDATE — ${airQuality.locationName.toUpperCase()}*`,
    `Today's Air: *AQI ${airQuality.aqi} (${tier.label})* | Cold air is holding smoke near the ground today.`,
    ``,
    `*1. School Drop-Off & Playtime Rules:*`,
    isSevere
      ? `• Please keep kids indoors for recess and sports today; keep asthma inhalers in school bags.`
      : `• Keep heavy outdoor play short before ${airQuality.bestWindow.startHour}.`,
    `• ${tier.maskGuidance}`,
    `• Best time to open classroom or home windows briefly: *${airQuality.bestWindow.startHour}–${airQuality.bestWindow.endHour}*.`,
    ``,
    `*2. Morning School-Run & Carpool Tips:*`,
    `• Share a ride for the 7:30 AM school run and switch off car/scooter engines while waiting at the gate so smoke doesn't build up.`,
    `• In cars, keep windows up and press the cabin 'recirculate air' button.`,
    ``,
    `*3. What We Can Do Together (${participatingHouseholds.toLocaleString()} Homes):*`,
    `• Zero burning of dry leaves, trash, or bonfires—please alert society guards if you see smoke.`,
    `• Sprinkle driveways with water and do wet mopping instead of dry sweeping so dust stays down.`,
    `• ${pledgeLine}`,
    `• Together, ${participatingHouseholds.toLocaleString()} homes cut *~${co2Tons} tons of CO₂ a week* (like taking *${carsOffRoad.toLocaleString()} cars* off local streets every day).`,
  ].join("\n");

  return {
    title: `${audience}: ${airQuality.locationName} Clean-Air Action Notice (AQI ${airQuality.aqi})`,
    audience,
    whatsappNotice,
    source: "demo-fallback",
    generatedAt: new Date().toISOString(),
  };
}

/**
 * POST /api/ai/community-brief
 * Generates a ready-to-share WhatsApp advisory for schools, parents, and RWAs
 * grounded in live AQI, winter smog dynamics, household context, and neighborhood pledges.
 */
export async function POST(request: Request) {
  const rateLimit = checkRateLimit(request, {
    namespace: "ai-community-brief",
  });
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

  const parsed = CommunityBriefRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid community brief request payload." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  try {
    const fallback = buildDeterministicBrief(input);

    if (!isGeminiConfigured()) {
      return NextResponse.json(fallback);
    }

    const {
      airQuality,
      participatingHouseholds,
      audience,
      activePledges,
      profile,
    } = input;
    const tier = getAqiTierTheme(airQuality.aqi, airQuality.pm25);

    const sensitiveList =
      profile?.sensitiveGroups && profile.sensitiveGroups.length > 0
        ? profile.sensitiveGroups.join(", ")
        : "children, seniors 65+, asthma-sensitive residents";
    const commuteLabel = profile?.commuteMode
      ? COMMUTE_MODE_LABELS[profile.commuteMode]
      : "school cars & two-wheelers";
    const cookingLabel = profile?.cookingFuel ?? "lpg";
    const budgetLabel = profile?.budgetPreference
      ? BUDGET_LABELS[profile.budgetPreference]
      : "Zero-cost & Budget-friendly";

    const safeCityTag = wrapUntrustedData(
      "untrusted_city",
      airQuality.locationName,
      100
    );
    const safePledgesTag =
      activePledges && activePledges.length > 0
        ? activePledges
            .map((p) => wrapUntrustedData("untrusted_pledge", p, 120))
            .join(", ")
        : "School Carpool Pod, Zero Waste Burning Watch";

    const systemInstruction = [
      "You are VayuGuard AI's neighborhood & school community helper.",
      PROMPT_INJECTION_GUARD,
      "Return ONLY valid raw JSON matching the exact schema — no markdown code fences.",
      "Write warm, clear WhatsApp notices at an 8th-grade reading level using *bold* headers and short action bullets. Avoid heavy jargon like 'thermal inversion' or 'particulate resuspension'; explain in plain words (e.g., 'Cold air traps smoke near the ground').",
    ].join(" ");

    const prompt = `Draft a ready-to-share WhatsApp community notice for "${audience}" in JSON format.

LOCAL TELEMETRY & WINTER SMOG DYNAMICS:
- Location: ${safeCityTag}
- AQI: ${airQuality.aqi} (${tier.label}), PM2.5: ${airQuality.pm25} µg/m³, PM10: ${airQuality.pm10} µg/m³
- Wind & Stagnant Cold-Air Dynamics: Wind ${airQuality.windKmh} km/h, Thermal inversion / stagnant cold-air risk: ${airQuality.inversionRisk} (trapping biomass & tailpipe PM2.5 near street level)
- Best time to open windows: ${sanitizePromptText(airQuality.bestWindow.startHour, 20)}–${sanitizePromptText(airQuality.bestWindow.endHour, 20)}
- Target participating households: ${participatingHouseholds}
- Active neighborhood pledges: ${safePledgesTag}

HOUSEHOLD CONTEXT:
- Sensitive groups to protect: ${sensitiveList}
- Typical local commute mode: ${commuteLabel}
- Common home cooking fuel: ${cookingLabel}, Budget focus: ${budgetLabel}

MUST INCLUDE:
1. Today's AQI & simple explanation of why cold air is trapping smoke
2. Safe school recess & transit rules for kids and sensitive members
3. Carpool & engine-off school-gate tips
4. Local neighborhood pollution-reduction steps (zero open-waste burning, wet-sprinkling/mopping, exhaust while cooking)

REQUIRED JSON:
{
  "title": "Concise notice title",
  "whatsappNotice": "Ready-to-paste multi-line WhatsApp message using *bold* section headers and bullet points (max 1400 chars)"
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
      const validated = GeminiBriefSchema.safeParse(parsedJson);

      if (!validated.success) {
        return NextResponse.json(fallback);
      }

      const responsePayload: CommunityBriefResponse = {
        title: validated.data.title,
        audience,
        whatsappNotice: validated.data.whatsappNotice,
        source: "gemini",
        model: aiResult.model,
        generatedAt: new Date().toISOString(),
      };

      return NextResponse.json(responsePayload);
    } catch {
      return NextResponse.json(fallback);
    }
  } catch (error) {
    console.error("Unexpected community-brief route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
