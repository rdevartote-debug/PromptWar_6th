import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postChatHandler } from "@/app/api/ai/chat/route";
import { POST as postCommunityBriefHandler } from "@/app/api/ai/community-brief/route";
import { POST as postIaqHacksHandler } from "@/app/api/ai/iaq-hacks/route";
import { POST as postRoutineHandler } from "@/app/api/ai/routine/route";
import { geminiIaqCache, geminiRoutineCache } from "@/lib/cache";
import type {
  CommunityBriefResponse,
  IaqHacksResponse,
} from "@/lib/types";

const baseProfile = {
  totalMembers: 4,
  sensitiveGroups: ["children-under-10", "asthma-respiratory"] as const,
  commuteMode: "public-transit" as const,
  dwellingType: "apartment" as const,
  cookingFuel: "lpg" as const,
  ownsAirPurifier: false,
  hasCrossVentilation: true,
  budgetPreference: "budget-friendly" as const,
};

const baseAirQuality = {
  locationName: "New Delhi — Anand Vihar",
  aqi: 448,
  pm25: 312,
  pm10: 468,
  windKmh: 4,
  inversionRisk: "Severe" as const,
  bestWindow: { startHour: "13:00", endHour: "16:00", avgPm25: 198 },
  lockdownZones: [
    {
      startHour: "05:00",
      endHour: "09:00",
      peakPm25: 344,
      reason: "Morning rush-hour winter smog",
    },
  ],
};

function jsonPost(url: string, body: unknown, ip: string): Request {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("AI API Routes — Security, Headers, Fallbacks & Rate Limits", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
    geminiRoutineCache.delete("test");
    geminiIaqCache.delete("test");
  });

  afterEach(() => {
    if (originalGeminiKey !== undefined) {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  });

  it("enforces HTTP 415 on non-JSON Content-Type across AI POST routes", async () => {
    const textReq = new Request("http://localhost/api/ai/iaq-hacks", {
      method: "POST",
      headers: {
        "Content-Type": "text/plain",
        "x-forwarded-for": "198.51.100.60",
      },
      body: "hello",
    });
    const res = await postIaqHacksHandler(textReq);
    expect(res.status).toBe(415);
  });

  it("POST /api/ai/iaq-hacks returns 200 demo-fallback with Cache-Control: no-store and 400 on invalid payload", async () => {
    const okRes = await postIaqHacksHandler(
      jsonPost(
        "http://localhost/api/ai/iaq-hacks",
        { profile: baseProfile, airQuality: baseAirQuality },
        "198.51.100.61"
      )
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
    const data = (await okRes.json()) as IaqHacksResponse;
    expect(data.source).toBe("demo-fallback");
    expect(data.hacks.length).toBeGreaterThanOrEqual(6);

    const badRes = await postIaqHacksHandler(
      jsonPost(
        "http://localhost/api/ai/iaq-hacks",
        { profile: { ownsAirPurifier: "yes" }, airQuality: baseAirQuality },
        "198.51.100.62"
      )
    );
    expect(badRes.status).toBe(400);
  });

  it("POST /api/ai/community-brief returns 200 demo-fallback with Cache-Control: no-store and 400 on invalid payload", async () => {
    const okRes = await postCommunityBriefHandler(
      jsonPost(
        "http://localhost/api/ai/community-brief",
        {
          airQuality: baseAirQuality,
          participatingHouseholds: 500,
          audience: "Combined Civic Notice",
          activePledges: ["School Carpool Pod"],
          profile: {
            sensitiveGroups: ["children-under-10"],
            commuteMode: "car",
            cookingFuel: "lpg",
            budgetPreference: "budget-friendly",
          },
        },
        "198.51.100.63"
      )
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
    const brief = (await okRes.json()) as CommunityBriefResponse;
    expect(brief.source).toBe("demo-fallback");
    expect(brief.whatsappNotice).toContain("VAYUGUARD");

    const badRes = await postCommunityBriefHandler(
      jsonPost(
        "http://localhost/api/ai/community-brief",
        {
          airQuality: baseAirQuality,
          participatingHouseholds: 2,
          audience: "Invalid Audience",
        },
        "198.51.100.64"
      )
    );
    expect(badRes.status).toBe(400);
  });

  it("POST /api/ai/chat streams demo-fallback text with Cache-Control: no-store and rejects invalid payloads", async () => {
    const okRes = await postChatHandler(
      jsonPost(
        "http://localhost/api/ai/chat",
        {
          messages: [{ role: "user", content: "How do I use a purifier tonight?" }],
          airQuality: baseAirQuality,
          profile: baseProfile,
        },
        "198.51.100.65"
      )
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
    expect(okRes.headers.get("X-Vayuguard-Mode")).toBe("demo-fallback");
    const streamedText = await okRes.text();
    expect(streamedText).toContain("Anand Vihar");

    const badRes = await postChatHandler(
      jsonPost(
        "http://localhost/api/ai/chat",
        { messages: [], airQuality: baseAirQuality, profile: baseProfile },
        "198.51.100.66"
      )
    );
    expect(badRes.status).toBe(400);
  });

  it("enforces HTTP 429 with Retry-After header after 20 requests in 60s", async () => {
    const ip = "198.51.100.99";
    for (let i = 0; i < 20; i++) {
      const res = await postRoutineHandler(
        jsonPost(
          "http://localhost/api/ai/routine",
          { profile: baseProfile, airQuality: baseAirQuality },
          ip
        )
      );
      expect(res.status).toBe(200);
    }

    const blocked = await postRoutineHandler(
      jsonPost(
        "http://localhost/api/ai/routine",
        { profile: baseProfile, airQuality: baseAirQuality },
        ip
      )
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
  });
});
