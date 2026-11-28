import { NextResponse } from "next/server";
import { jsonResponse, validateJsonBody, withRateLimit } from "@/lib/api-utils";
import { getAqiTierTheme, getCigaretteEquivalent } from "@/lib/calculations";
import { generateWithModelFallback, isGeminiConfigured } from "@/lib/gemini";
import { BUDGET_LABELS, COMMUTE_MODE_LABELS } from "@/lib/profile";
import {
  CopilotRequestSchema,
  PROMPT_INJECTION_GUARD,
  wrapUntrustedData,
} from "@/lib/schemas";

/**
 * POST /api/ai/copilot
 * Non-streaming Gemini triage endpoint grounded in location, winter smog dynamics,
 * and optional FamilyProfile context.
 */
export async function POST(request: Request) {
  const rateLimit = withRateLimit(request, "ai-copilot");
  if (rateLimit instanceof NextResponse) return rateLimit;

  const validatedBody = await validateJsonBody(
    request,
    CopilotRequestSchema,
    "Invalid copilot request payload."
  );
  if (validatedBody instanceof NextResponse) return validatedBody;

  const { question, context, profile } = validatedBody.data;
  try {
    const tier = getAqiTierTheme(context.aqi, context.pm25);

    if (!isGeminiConfigured()) {
      const cigs = getCigaretteEquivalent(context.pm25);
      return jsonResponse({
        mode: "offline-guidance",
        answer: [
          `**${context.locationName} · AQI ${context.aqi} (${tier.label})**`,
          `Current PM2.5 is **${context.pm25} µg/m³** (~${cigs} cigarettes/day equivalent) with ${context.windKmh} km/h wind and ${context.inversionRisk} stagnant cold-air smog trapping.`,
          `• **Masking:** ${tier.maskGuidance}`,
          `• **Ventilation:** ${tier.ventilationGuidance}`,
          `_(Add \`GEMINI_API_KEY\` to \`.env.local\` to enable live Gemini reasoning for personalized family & school triage.)_`,
        ].join("\n\n"),
      });
    }

    const sensitiveText =
      profile?.sensitiveGroups && profile.sensitiveGroups.length > 0
        ? profile.sensitiveGroups.join(", ")
        : "children & seniors";
    const commuteText = profile?.commuteMode
      ? COMMUTE_MODE_LABELS[profile.commuteMode]
      : "mixed daily transit";
    const cookingText = profile?.cookingFuel ?? "lpg";
    const budgetText = profile?.budgetPreference
      ? BUDGET_LABELS[profile.budgetPreference]
      : "Budget-friendly";

    const safeCityTag = wrapUntrustedData(
      "untrusted_city",
      context.locationName,
      100
    );
    const safeQuestion = wrapUntrustedData(
      "untrusted_user_input",
      question,
      500
    );

    const systemInstruction = [
      "You are VayuGuard AI, a friendly, practical neighborhood air-safety advisor for families, parents, and seniors.",
      PROMPT_INJECTION_GUARD,
      "Write at an 8th-grade reading level using short, scannable action bullets (WHAT to do, HOW to do it, and WHY it helps in 1–2 sentences). Avoid jargon.",
      `Live air & winter smog dynamics: Location=${safeCityTag}, AQI=${context.aqi} (${tier.label}), PM2.5=${context.pm25} µg/m³, PM10=${context.pm10} µg/m³, Wind=${context.windKmh} km/h, Thermal inversion / stagnant cold-air trapping risk=${context.inversionRisk} (holding biomass & tailpipe PM2.5 low).`,
      `Household context: Sensitive groups=${sensitiveText}, Commute=${commuteText}, Cooking fuel=${cookingText}, Budget tier=${budgetText}.`,
      "Never give a medical diagnosis; advise seeing a doctor for acute breathing symptoms.",
    ].join(" ");

    const result = await generateWithModelFallback({
      contents: safeQuestion,
      systemInstruction,
    });

    if (result) {
      return jsonResponse({
        mode: "gemini",
        model: result.model,
        answer: result.text,
      });
    }

    return jsonResponse({
      mode: "offline-guidance",
      answer: `Gemini API is temporarily busy (${tier.label} · AQI ${context.aqi}). Immediate guidance: ${tier.maskGuidance} ${tier.ventilationGuidance}`,
    });
  } catch (error) {
    console.error("Unexpected copilot route error:", error);
    return jsonResponse({ error: "Internal server error" }, { status: 500 });
  }
}
