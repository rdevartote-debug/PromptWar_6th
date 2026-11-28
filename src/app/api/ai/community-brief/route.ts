import { NextResponse } from "next/server";
import { generateStructuredAI } from "@/lib/ai-runner";
import { jsonResponse, validateJsonBody, withRateLimit } from "@/lib/api-utils";
import { getAqiTierTheme } from "@/lib/calculations";
import { buildCommunityBriefFallback } from "@/lib/fallbacks";
import { BUDGET_LABELS, COMMUTE_MODE_LABELS } from "@/lib/profile";
import {
  CommunityBriefRequestSchema,
  GeminiBriefSchema,
  PROMPT_INJECTION_GUARD,
  sanitizePromptText,
  wrapUntrustedData,
} from "@/lib/schemas";
import type { CommunityBriefResponse } from "@/lib/types";

/**
 * POST /api/ai/community-brief
 * Generates a ready-to-share WhatsApp advisory for schools, parents, and RWAs
 * grounded in live AQI, winter smog dynamics, household context, and neighborhood pledges.
 */
export async function POST(request: Request) {
  const rateLimit = withRateLimit(request, "ai-community-brief");
  if (rateLimit instanceof NextResponse) return rateLimit;

  const validatedBody = await validateJsonBody(
    request,
    CommunityBriefRequestSchema,
    "Invalid community brief request payload."
  );
  if (validatedBody instanceof NextResponse) return validatedBody;

  const input = validatedBody.data;
  try {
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

    const { result } = await generateStructuredAI({
      prompt,
      systemInstruction,
      outputSchema: GeminiBriefSchema,
      fallback: buildCommunityBriefFallback(input),
      mapResult: (parsed, model): CommunityBriefResponse => ({
        title: parsed.title,
        audience,
        whatsappNotice: parsed.whatsappNotice,
        source: "gemini",
        model,
        generatedAt: new Date().toISOString(),
      }),
    });

    return jsonResponse(result);
  } catch (error) {
    console.error("Unexpected community-brief route error:", error);
    return jsonResponse({ error: "Internal server error" }, { status: 500 });
  }
}
