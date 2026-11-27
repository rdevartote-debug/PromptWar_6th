import { z } from "zod";
import { getAqiTierTheme, getCigaretteEquivalent } from "@/lib/aqi";
import {
  generateStreamWithModelFallback,
  isGeminiConfigured,
} from "@/lib/gemini";
import {
  BUDGET_LABELS,
  COMMUTE_MODE_LABELS,
  SENSITIVE_GROUP_OPTIONS,
} from "@/lib/profile";

const ChatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(2000),
      })
    )
    .min(1)
    .max(20),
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
    hourlySample: z
      .array(
        z.object({
          hour: z.string(),
          pm25: z.number(),
          aqi: z.number(),
        })
      )
      .optional(),
  }),
  profile: z.object({
    totalMembers: z.number().int().min(1).max(20),
    sensitiveGroups: z.array(z.string()),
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
});

function buildFallbackChatText(
  input: z.infer<typeof ChatRequestSchema>
): string {
  const { messages, airQuality, profile } = input;
  const lastQuestion =
    messages[messages.length - 1]?.content.toLowerCase() ?? "";
  const tier = getAqiTierTheme(airQuality.aqi, airQuality.pm25);
  const cigs = getCigaretteEquivalent(airQuality.pm25);
  const { bestWindow } = airQuality;

  if (
    lastQuestion.includes("purifier") ||
    lastQuestion.includes("diy") ||
    lastQuestion.includes("indoor")
  ) {
    return [
      `### Tonight's Indoor Air Action (${airQuality.locationName})`,
      `- **Current outdoor PM2.5:** ${airQuality.pm25} µg/m³ (**${tier.label}**, ~${cigs} cigarettes/day equivalent).`,
      profile.ownsAirPurifier
        ? `- **Your purifier:** Place it 30 cm off the wall in the main sleeping room, vacuum the mesh pre-filter, and keep doors shut on High/Auto.`
        : `- **DIY Corsi-Rosenthal filter:** Tape a square box fan (blowing up) onto 4 MERV-13 or replacement HEPA panels sealed with duct tape — it forces closed-room air repeatedly through filter media to drop PM2.5 by ~40–50%.`,
      `- **Why this works:** Sealing door/window gaps with damp rolled towels prevents nocturnal inversion smog from seeping in while filtration captures suspended ultrafine soot.`,
    ].join("\n");
  }

  if (lastQuestion.includes("sunset") || lastQuestion.includes("worse")) {
    return [
      `### Why Smog Spikes After Sunset in ${airQuality.locationName}`,
      `- **Nocturnal thermal inversion:** After sunset, the ground cools rapidly and chills the lowest 100–200 meters of air beneath warmer air aloft, acting like an invisible lid.`,
      `- **Low wind (${airQuality.windKmh} km/h):** With **${airQuality.inversionRisk}** inversion risk, evening rush-hour exhaust, cooking smoke, and road dust cannot disperse upward.`,
      `- **Best action:** Seal exterior windows before 17:30 and save brief airing for **${bestWindow.startHour}–${bestWindow.endHour}** when solar heating breaks the inversion.`,
    ].join("\n");
  }

  return [
    `### Grounded Guidance for ${airQuality.locationName} (AQI ${airQuality.aqi} · ${tier.label})`,
    `- **Safety first:** Outdoor PM2.5 is **${airQuality.pm25} µg/m³** (~${cigs} cigarettes/day equivalent). ${tier.maskGuidance}`,
    `- **Best outdoor/ventilation window:** **${bestWindow.startHour}–${bestWindow.endHour}** (lowest forecasted PM2.5 ~${bestWindow.avgPm25} µg/m³) when daytime mixing peaks.`,
    `- **Why it matters for your household:** With **${COMMUTE_MODE_LABELS[profile.commuteMode]}** commute and **${profile.ownsAirPurifier ? "HEPA filtration" : BUDGET_LABELS[profile.budgetPreference]}**, minimizing exposure during peak inversion protects sensitive lungs.`,
    `- **Medical note:** VayuGuard provides environmental guidance, not medical diagnosis. If anyone experiences wheezing, chest tightness, or persistent shortness of breath, please consult a licensed doctor promptly.`,
  ].join("\n");
}

function streamTextAsResponse(
  text: string,
  mode: "gemini" | "demo-fallback",
  model?: string
): Response {
  const encoder = new TextEncoder();
  const words = text.split(/(?<=\s)/);
  const stream = new ReadableStream({
    async start(controller) {
      for (const word of words) {
        controller.enqueue(encoder.encode(word));
        await new Promise((r) => setTimeout(r, 12));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Vayuguard-Mode": mode,
      ...(model ? { "X-Vayuguard-Model": model } : {}),
    },
  });
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = ChatRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid chat payload", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const input = parsed.data;
  try {
    const { messages, airQuality, profile } = input;
    const tier = getAqiTierTheme(airQuality.aqi, airQuality.pm25);

    const sensitiveLabels = SENSITIVE_GROUP_OPTIONS.filter((g) =>
      profile.sensitiveGroups.includes(g.id)
    ).map((g) => g.label);

    const hourlyCompact =
      airQuality.hourlySample
        ?.filter((_, idx) => idx % 3 === 0)
        .map((pt) => `${pt.hour}:${pt.pm25}µg/m³`)
        .join(", ") ?? "24h profile active";

    if (!isGeminiConfigured()) {
      return streamTextAsResponse(
        buildFallbackChatText(input),
        "demo-fallback"
      );
    }

    const systemInstruction = [
      "You are 'Ask VayuGuard', a calm, grounded civic air-quality and family protection copilot.",
      "RULES:",
      "1. Answer concisely using clean markdown (short bullets and **bold** action windows).",
      "2. Prioritize respiratory & cardiovascular health safety above convenience.",
      "3. Always explain the scientific 'why' behind your recommendation (e.g., thermal inversion, PM2.5 size penetration, cold-start emissions, indoor NO₂ accumulation).",
      "4. NEVER provide a medical diagnosis or prescribe medication. If the user describes acute symptoms (wheezing, shortness of breath, chest pain, severe asthma flare), immediately advise consulting a doctor or seeking medical care.",
      "",
      "LIVE CONTEXT:",
      `- City/Location: ${airQuality.locationName}`,
      `- Current AQI: ${airQuality.aqi} (${tier.label}), PM2.5: ${airQuality.pm25} µg/m³, PM10: ${airQuality.pm10} µg/m³`,
      `- Weather & Inversion: Wind ${airQuality.windKmh} km/h, Inversion Risk: ${airQuality.inversionRisk}`,
      `- Hourly Forecast Snapshot: Best ventilation window ${airQuality.bestWindow.startHour}–${airQuality.bestWindow.endHour} (avg ${airQuality.bestWindow.avgPm25} µg/m³); Peak Lockdown zones: ${JSON.stringify(airQuality.lockdownZones)}; Curve: ${hourlyCompact}`,
      `- Family Profile: ${profile.totalMembers} members; Sensitive groups: ${sensitiveLabels.join(", ") || "None listed"}; Commute: ${COMMUTE_MODE_LABELS[profile.commuteMode]}; Home: ${profile.dwellingType}, cooking fuel: ${profile.cookingFuel}, owns purifier: ${profile.ownsAirPurifier}, cross-ventilation: ${profile.hasCrossVentilation}; Budget tier: ${BUDGET_LABELS[profile.budgetPreference]}.`,
    ].join("\n");

    const contents = messages.map((m) => ({
      role: m.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: m.content }],
    }));

    const streamResult = await generateStreamWithModelFallback({
      contents,
      systemInstruction,
      temperature: 0.35,
    });

    if (!streamResult) {
      return streamTextAsResponse(
        buildFallbackChatText(input),
        "demo-fallback"
      );
    }

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          if (streamResult.firstChunk?.text) {
            controller.enqueue(encoder.encode(streamResult.firstChunk.text));
          }
          for await (const chunk of streamResult.stream) {
            const chunkText = chunk.text;
            if (chunkText) {
              controller.enqueue(encoder.encode(chunkText));
            }
          }
        } catch (err) {
          console.error("Streaming interrupted:", err);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Vayuguard-Mode": "gemini",
        "X-Vayuguard-Model": streamResult.model,
      },
    });
  } catch (error) {
    console.error("Unexpected chat route error:", error);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
