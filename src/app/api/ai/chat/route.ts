import { NextResponse } from "next/server";
import type { z } from "zod";
import { validateJsonBody, withRateLimit } from "@/lib/api-utils";
import { formatLockdownZonesSummary } from "@/lib/aqi-payload";
import { getAqiTierTheme, getCigaretteEquivalent } from "@/lib/calculations";
import { generateStreamWithModelFallback, isGeminiConfigured } from "@/lib/gemini";
import {
  BUDGET_LABELS,
  COMMUTE_MODE_LABELS,
  SENSITIVE_GROUP_OPTIONS,
} from "@/lib/profile";
import {
  ChatRequestSchema,
  PROMPT_INJECTION_GUARD,
  sanitizePromptText,
  wrapUntrustedData,
} from "@/lib/schemas";

type ChatInput = z.infer<typeof ChatRequestSchema>;

function buildFallbackChatText(input: ChatInput): string {
  const { messages, airQuality, profile } = input;
  const lastQuestion = messages[messages.length - 1]?.content.toLowerCase() ?? "";
  const tier = getAqiTierTheme(airQuality.aqi, airQuality.pm25);
  const cigs = getCigaretteEquivalent(airQuality.pm25);
  const { bestWindow } = airQuality;

  if (
    lastQuestion.includes("purifier") ||
    lastQuestion.includes("diy") ||
    lastQuestion.includes("indoor")
  ) {
    return [
      `### How to Keep Smog Out Tonight (${airQuality.locationName})`,
      `- **Outside air right now:** AQI ${airQuality.aqi} (**${tier.label}** — like breathing ~${cigs} cigarettes today).`,
      profile.ownsAirPurifier
        ? `- **Run your purifier smartly:** Put it 1 foot away from the wall in the bedroom, shut the door tight, and run it on High or Auto.`
        : `- **Seal gaps & build a DIY filter:** Place a rolled damp towel along the bottom gap of your main door, do wet mopping instead of dry sweeping, and tape 4 MERV-13/HEPA filter panels to a box fan to clean bedroom air.`,
      `- **Why this helps:** Cold night air traps smoke low outside, so sealing cracks and catching dust indoors keeps your sleeping room much safer.`,
    ].join("\n");
  }

  if (lastQuestion.includes("sunset") || lastQuestion.includes("worse")) {
    return [
      `### Why Smog Gets Worse Right After Sunset`,
      `- **Cold air acts like a lid:** Once the sun goes down, the ground cools fast and chills the air near street level, trapping traffic and cooking smoke close to where we breathe.`,
      `- **Light winds (${airQuality.windKmh} km/h):** With calm evening wind, smoke from cars, scooters, and stoves lingers instead of blowing away.`,
      `- **What to do:** Shut all windows by 5:30 PM, and save opening windows for **${bestWindow.startHour}–${bestWindow.endHour}** when afternoon sun warms the air and clears haze.`,
    ].join("\n");
  }

  if (
    lastQuestion.includes("park") ||
    lastQuestion.includes("outside") ||
    lastQuestion.includes("play")
  ) {
    return [
      `### Outdoor & Park Timing Today (${airQuality.locationName} · AQI ${airQuality.aqi})`,
      `- **Best window:** If air is moderate, keep outdoor play brief around **${bestWindow.startHour}–${bestWindow.endHour}** (~${bestWindow.avgPm25} µg/m³). ${airQuality.pm25 > 120 ? "Because smog is severe today, skip outdoor park play and keep kids indoors." : ""}`,
      `- **Why:** Cold morning and evening air traps heavy smoke at kid height, while midday warmth lifts some haze.`,
    ].join("\n");
  }

  if (
    lastQuestion.includes("scooter") ||
    lastQuestion.includes("two-wheeler") ||
    lastQuestion.includes("mask") ||
    lastQuestion.includes("commute")
  ) {
    return [
      `### Safer Commute & Mask Guide (AQI ${airQuality.aqi} · ${tier.label})`,
      `- **Masking:** ${tier.maskGuidance}`,
      `- **On two-wheelers or walks:** Wear clear riding glasses to block eye irritation and leave space behind bus/truck tailpipes at red lights.`,
    ].join("\n");
  }

  return [
    `### Today's Simple Guide for ${airQuality.locationName} (AQI ${airQuality.aqi} · ${tier.label})`,
    `- **What to do right now:** ${tier.maskGuidance}`,
    `- **Best time to open windows:** **${bestWindow.startHour}–${bestWindow.endHour}** when daytime warmth helps clear out smog (lowest around ${bestWindow.avgPm25} µg/m³).`,
    `- **For your household:** On your **${COMMUTE_MODE_LABELS[profile.commuteMode]}** trips, keep exposure short; at home, do wet mopping instead of dry sweeping so dust doesn't fly back into the air.`,
    `- **Medical note:** VayuGuard shares air-safety tips, not medical diagnoses. If anyone has wheezing, chest tightness, or trouble breathing, please see a doctor right away.`,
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
      "Cache-Control": "no-store, max-age=0",
      "X-Vayuguard-Mode": mode,
      ...(model ? { "X-Vayuguard-Model": model } : {}),
    },
  });
}

function buildChatSystemInstruction(input: ChatInput): string {
  const { airQuality, profile } = input;
  const tier = getAqiTierTheme(airQuality.aqi, airQuality.pm25);
  const sensitiveLabels = SENSITIVE_GROUP_OPTIONS.filter((g) =>
    profile.sensitiveGroups.includes(g.id)
  ).map((g) => g.label);

  const hourlyCompact =
    airQuality.hourlySample
      ?.filter((_, idx) => idx % 3 === 0)
      .map((pt) => `${sanitizePromptText(pt.hour, 20)}:${pt.pm25}µg/m³`)
      .join(", ") ?? "24h profile active";

  const safeCityTag = wrapUntrustedData("untrusted_city", airQuality.locationName, 100);
  const safeZonesSummary = formatLockdownZonesSummary(airQuality.lockdownZones);

  return [
    "You are 'Ask VayuGuard', a warm, practical neighborly air-safety guide for everyday city families.",
    PROMPT_INJECTION_GUARD,
    "TONE & CLARITY RULES:",
    "1. Write in plain, everyday language (8th-grade reading level) using clean markdown bullets and **bold** timings. Avoid heavy jargon like 'thermal inversion', 'particulate resuspension', or 'infiltration rate'; if mentioning a science idea, explain it in one simple sentence (e.g., 'Cold night air traps smog near the ground').",
    "2. Anchor advice to real daily moments (e.g., 'Before the 7:30 AM school run', 'While cooking dinner/tadka', 'On your evening scooter ride', 'Do wet mopping instead of dry sweeping', 'Place a rolled damp towel along the bottom gap of your main door').",
    "3. Action-first structure: tell the user WHAT to do, HOW to do it, and WHY it helps in 1–2 short sentences.",
    "4. NEVER diagnose medical conditions or prescribe medicine. If someone mentions wheezing, chest tightness, or trouble breathing, advise seeing a doctor right away.",
    "",
    "LIVE CONTEXT:",
    `- City/Location: ${safeCityTag}`,
    `- Current AQI: ${airQuality.aqi} (${tier.label}), PM2.5: ${airQuality.pm25} µg/m³, PM10: ${airQuality.pm10} µg/m³`,
    `- Weather: Wind ${airQuality.windKmh} km/h, Winter smog dynamics: ${airQuality.inversionRisk} thermal inversion / stagnant cold-air trapping (holding biomass & tailpipe PM2.5 near street level)`,
    `- Today's Windows: Best time to open windows ${sanitizePromptText(airQuality.bestWindow.startHour, 20)}–${sanitizePromptText(airQuality.bestWindow.endHour, 20)} (avg ${airQuality.bestWindow.avgPm25} µg/m³); Stay-indoors peaks: ${safeZonesSummary}; Hourly trend: ${hourlyCompact}`,
    `- Family Profile: ${profile.totalMembers} people; Sensitive members: ${sensitiveLabels.join(", ") || "None listed"}; Commute: ${COMMUTE_MODE_LABELS[profile.commuteMode]}; Home: ${profile.dwellingType}, stove: ${profile.cookingFuel}, owns purifier: ${profile.ownsAirPurifier}, cross-ventilation: ${profile.hasCrossVentilation}; Budget: ${BUDGET_LABELS[profile.budgetPreference]}.`,
  ].join("\n");
}

function createGeminiTextStream(
  streamResult: NonNullable<Awaited<ReturnType<typeof generateStreamWithModelFallback>>>
): Response {
  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      try {
        if (streamResult.firstChunk?.text) {
          controller.enqueue(encoder.encode(streamResult.firstChunk.text));
        }
        for await (const chunk of streamResult.stream) {
          if (chunk.text) controller.enqueue(encoder.encode(chunk.text));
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
      "Cache-Control": "no-store, max-age=0",
      "X-Vayuguard-Mode": "gemini",
      "X-Vayuguard-Model": streamResult.model,
    },
  });
}

/**
 * POST /api/ai/chat
 * Streams plain-English respiratory & smog guidance grounded in the active city's
 * AQI, 24-hour forecast windows, and household FamilyProfile.
 */
export async function POST(request: Request) {
  const rateLimit = withRateLimit(request, "ai-chat");
  if (rateLimit instanceof NextResponse) return rateLimit;

  const validatedBody = await validateJsonBody(
    request,
    ChatRequestSchema,
    "Invalid chat request payload."
  );
  if (validatedBody instanceof NextResponse) return validatedBody;

  const input = validatedBody.data;
  try {
    if (!isGeminiConfigured()) {
      return streamTextAsResponse(buildFallbackChatText(input), "demo-fallback");
    }

    const contents = input.messages.map((m) => ({
      role: m.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [
        {
          text:
            m.role === "user"
              ? wrapUntrustedData("untrusted_user_input", m.content, 500)
              : sanitizePromptText(m.content, 4000),
        },
      ],
    }));

    const streamResult = await generateStreamWithModelFallback({
      contents,
      systemInstruction: buildChatSystemInstruction(input),
      temperature: 0.35,
    });

    return streamResult
      ? createGeminiTextStream(streamResult)
      : streamTextAsResponse(buildFallbackChatText(input), "demo-fallback");
  } catch (error) {
    console.error("Unexpected chat route error:", error);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
