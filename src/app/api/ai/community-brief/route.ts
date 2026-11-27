import { NextResponse } from "next/server";
import { z } from "zod";
import { getAqiTierTheme } from "@/lib/aqi";
import { generateWithModelFallback, isGeminiConfigured } from "@/lib/gemini";
import type { CommunityBriefResponse } from "@/lib/types";

const CommunityBriefRequestSchema = z.object({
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
  }),
  participatingHouseholds: z.number().int().min(10).max(5000),
  audience: z.enum([
    "Combined Civic Notice",
    "School & Parents",
    "RWA & Neighborhood",
  ]),
  activePledges: z.array(z.string()).max(8).optional(),
});

const GeminiBriefSchema = z.object({
  title: z.string().min(6).max(140),
  whatsappNotice: z.string().min(80).max(1600),
});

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
    `*VAYUGUARD CIVIC AIR ADVISORY — ${airQuality.locationName.toUpperCase()}*`,
    `Status: *AQI ${airQuality.aqi} (${tier.label})* | PM2.5: ${airQuality.pm25} µg/m³ | Inversion Risk: ${airQuality.inversionRisk}`,
    ``,
    `*1. School Recess & Morning Transit Rules:*`,
    isSevere
      ? `• Shift all outdoor assemblies and PT classes indoors today; keep asthma rescue inhalers in school clinics.`
      : `• Limit high-exertion outdoor sports for sensitive students before ${airQuality.bestWindow.startHour}.`,
    `• ${tier.maskGuidance}`,
    `• Safest brief classroom/home airing window: *${airQuality.bestWindow.startHour}–${airQuality.bestWindow.endHour}*.`,
    ``,
    `*2. Carpool & Commute Tips:*`,
    `• Join block carpool pods for morning drop-off; turn engines OFF during >30s gate waits to cut cold-start NOx/PM2.5.`,
    `• Keep car cabin AC on *recirculation mode* until mid-afternoon.`,
    ``,
    `*3. Local Neighborhood Action (${participatingHouseholds.toLocaleString()} Families Target):*`,
    `• Strictly zero leaf/trash burning by security or maintenance staff; wet-sweep driveways instead of dry brooming.`,
    `• ${pledgeLine}`,
    `• Collective impact if ${participatingHouseholds.toLocaleString()} households participate: *~${co2Tons} tons CO₂/week avoided* (~${carsOffRoad.toLocaleString()} cars off road daily).`,
  ].join("\n");

  return {
    title: `${audience}: ${airQuality.locationName} Clean-Air Action Notice (AQI ${airQuality.aqi})`,
    audience,
    whatsappNotice,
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

  const parsed = CommunityBriefRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid community brief request",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  try {
    const fallback = buildDeterministicBrief(input);

    if (!isGeminiConfigured()) {
      return NextResponse.json(fallback);
    }

    const { airQuality, participatingHouseholds, audience, activePledges } =
      input;
    const tier = getAqiTierTheme(airQuality.aqi, airQuality.pm25);

    const systemInstruction = [
      "You are VayuGuard AI's municipal & RWA communications coordinator.",
      "Return ONLY valid raw JSON matching the exact schema — no markdown code fences.",
      "Write calm, authoritative, practical WhatsApp/community notices with *bold* WhatsApp formatting and crisp bullet points.",
    ].join(" ");

    const prompt = `Draft a ready-to-share WhatsApp community notice for "${audience}" in JSON format.

LOCAL TELEMETRY:
- Location: ${airQuality.locationName}
- AQI: ${airQuality.aqi} (${tier.label}), PM2.5: ${airQuality.pm25} µg/m³, PM10: ${airQuality.pm10} µg/m³
- Wind: ${airQuality.windKmh} km/h, Inversion Risk: ${airQuality.inversionRisk}
- Best Ventilation Window: ${airQuality.bestWindow.startHour}–${airQuality.bestWindow.endHour}
- Target participating households: ${participatingHouseholds}
- Active neighborhood pledges: ${activePledges?.join(", ") || "School Carpool Pod, Zero Waste Burning Watch"}

MUST INCLUDE:
1. Today's AQI & inversion risk headline
2. Safe school recess & transit rules
3. Carpool & cold-start reduction tips
4. Local neighborhood pollution-reduction steps (zero open-waste burning, wet-sprinkling/mopping)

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
