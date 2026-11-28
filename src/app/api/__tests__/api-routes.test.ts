import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAqiHandler } from "@/app/api/aqi/route";
import { POST as postRoutineHandler } from "@/app/api/ai/routine/route";
import { aqiScenarioCache, geocodeCache, geminiRoutineCache } from "@/lib/cache";
import type { DailyRoutinePlan } from "@/lib/types";

const validRoutinePayload = {
  profile: {
    totalMembers: 4,
    sensitiveGroups: ["children-under-10", "asthma-respiratory"],
    commuteMode: "public-transit",
    dwellingType: "apartment",
    cookingFuel: "lpg",
    ownsAirPurifier: false,
    hasCrossVentilation: true,
    budgetPreference: "budget-friendly",
  },
  airQuality: {
    locationName: "New Delhi — Anand Vihar",
    aqi: 448,
    pm25: 312,
    pm10: 468,
    windKmh: 4,
    inversionRisk: "Severe",
    bestWindow: { startHour: "13:00", endHour: "16:00", avgPm25: 198 },
    lockdownZones: [
      {
        startHour: "05:00",
        endHour: "09:00",
        peakPm25: 344,
        reason: "Morning rush-hour winter smog",
      },
    ],
  },
};

describe("GET /api/aqi route handler", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    geocodeCache.delete("city:jaipur");
    aqiScenarioCache.delete("loc:26.91,75.79:jaipur, india");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("returns 200 with preset telemetry for calibrated demo scenarios without external HTTP calls", async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy;

    const req = new Request(
      "http://localhost/api/aqi?scenario=delhi-winter-peak"
    );
    const res = await getAqiHandler(req);

    expect(res.status).toBe(200);
    const body = (await res.json()) as { id: string; aqi: number };
    expect(body.id).toBe("delhi-winter-peak");
    expect(body.aqi).toBe(448);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns 200 for live Open-Meteo city lookups using mocked external fetches", async () => {
    const mockFetch = vi.fn(async (url: string | URL | Request) => {
      const urlStr = String(url);
      if (urlStr.includes("geocoding-api.open-meteo.com")) {
        return Response.json({
          results: [
            {
              name: "Jaipur",
              country: "India",
              admin1: "Rajasthan",
              latitude: 26.9124,
              longitude: 75.7873,
            },
          ],
        });
      }
      if (urlStr.includes("air-quality-api.open-meteo.com")) {
        return Response.json({
          current: {
            pm2_5: 95,
            pm10: 140,
            nitrogen_dioxide: 42,
            ozone: 35,
            carbon_monoxide: 1200,
            sulphur_dioxide: 14,
            us_aqi: 171,
            european_aqi: 82,
          },
          hourly: {
            time: Array.from(
              { length: 24 },
              (_, i) => `2026-01-15T${String(i).padStart(2, "0")}:00`
            ),
            pm2_5: Array.from({ length: 24 }, (_, i) =>
              i >= 13 && i <= 15 ? 45 : 110
            ),
            us_aqi: Array.from({ length: 24 }, (_, i) =>
              i >= 13 && i <= 15 ? 124 : 179
            ),
            european_aqi: Array.from({ length: 24 }, () => 75),
          },
        });
      }
      return Response.json({
        current: {
          temperature_2m: 15,
          relative_humidity_2m: 62,
          wind_speed_10m: 7,
        },
        hourly: {
          wind_speed_10m: Array.from({ length: 24 }, () => 7),
        },
      });
    });

    globalThis.fetch = mockFetch as typeof fetch;

    const res = await getAqiHandler(
      new Request("http://localhost/api/aqi?scenario=live&city=Jaipur")
    );

    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      locationName: string;
      aqi: number;
      source: string;
    };
    expect(data.locationName).toBe("Jaipur, India");
    expect(data.aqi).toBe(171);
    expect(data.source).toBe("live-sensor");
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("returns HTTP 400 when query parameters violate Zod bounds", async () => {
    const res = await getAqiHandler(
      new Request("http://localhost/api/aqi?lat=999&lon=77")
    );
    expect(res.status).toBe(400);
    const err = (await res.json()) as { error: string };
    expect(err.error).toBe("Invalid AQI query parameters.");
  });
});

describe("POST /api/ai/routine route handler", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
    geminiRoutineCache.delete("test");
  });

  afterEach(() => {
    if (originalGeminiKey !== undefined) {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  });

  it("returns 200 with deterministic demo-fallback routine when GEMINI_API_KEY is unset", async () => {
    const req = new Request("http://localhost/api/ai/routine", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.20",
      },
      body: JSON.stringify(validRoutinePayload),
    });

    const res = await postRoutineHandler(req);
    expect(res.status).toBe(200);

    const plan = (await res.json()) as DailyRoutinePlan;
    expect(plan.source).toBe("demo-fallback");
    expect(plan.timeBlocks).toHaveLength(4);
    expect(plan.lowEmissionSwaps).toHaveLength(3);
  });

  it("returns HTTP 400 on malformed JSON or invalid profile/AQI payloads", async () => {
    const badJsonReq = new Request("http://localhost/api/ai/routine", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.21",
      },
      body: "{not-json",
    });
    expect((await postRoutineHandler(badJsonReq)).status).toBe(400);

    const invalidPayloadReq = new Request("http://localhost/api/ai/routine", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.22",
      },
      body: JSON.stringify({
        ...validRoutinePayload,
        profile: { ...validRoutinePayload.profile, totalMembers: 0 },
      }),
    });
    const res = await postRoutineHandler(invalidPayloadReq);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("Invalid routine request payload.");
  });
});
