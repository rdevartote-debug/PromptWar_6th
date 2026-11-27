import { NextResponse } from "next/server";
import { z } from "zod";
import { getAqiTierTheme, getCigaretteEquivalent } from "@/lib/aqi";
import { generateWithModelFallback, isGeminiConfigured } from "@/lib/gemini";

const CopilotRequestSchema = z.object({
  question: z.string().min(1).max(1200),
  context: z.object({
    locationName: z.string(),
    aqi: z.number(),
    pm25: z.number(),
    pm10: z.number(),
    windKmh: z.number(),
    inversionRisk: z.string(),
  }),
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = CopilotRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid copilot payload", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { question, context } = parsed.data;
  try {
    const tier = getAqiTierTheme(context.aqi, context.pm25);

    if (!isGeminiConfigured()) {
      const cigs = getCigaretteEquivalent(context.pm25);
      return NextResponse.json({
        mode: "offline-guidance",
        answer: [
          `**${context.locationName} · AQI ${context.aqi} (${tier.label})**`,
          `Current PM2.5 is **${context.pm25} µg/m³** (~${cigs} cigarettes/day equivalent) with ${context.windKmh} km/h wind and ${context.inversionRisk} inversion risk.`,
          `• **Masking:** ${tier.maskGuidance}`,
          `• **Ventilation:** ${tier.ventilationGuidance}`,
          `_(Add \`GEMINI_API_KEY\` to \`.env.local\` to enable live Gemini reasoning for personalized family & school triage.)_`,
        ].join("\n\n"),
      });
    }

    const systemInstruction = [
      "You are VayuGuard AI, a calm, evidence-based civic air-quality and family health advisor.",
      "Provide concise, practical, non-alarmist guidance tailored to families, children, elderly relatives, and indoor air filtration.",
      `Current telemetry: Location=${context.locationName}, AQI=${context.aqi} (${tier.label}), PM2.5=${context.pm25} µg/m³, PM10=${context.pm10} µg/m³, Wind=${context.windKmh} km/h, InversionRisk=${context.inversionRisk}.`,
      "Format with short scannable bullet points and specific action windows.",
    ].join(" ");

    const result = await generateWithModelFallback({
      contents: question,
      systemInstruction,
    });

    if (result) {
      return NextResponse.json({
        mode: "gemini",
        model: result.model,
        answer: result.text,
      });
    }

    return NextResponse.json(
      {
        mode: "offline-guidance",
        answer: `Gemini API is temporarily busy (${tier.label} · AQI ${context.aqi}). Immediate guidance: ${tier.maskGuidance} ${tier.ventilationGuidance}`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Unexpected copilot route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
