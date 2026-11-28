import { NextResponse } from "next/server";
import type { z } from "zod";
import { withRateLimit } from "@/lib/api-utils";
import {
  analyzeVentilationAndLockdown,
  calculateAqiFromPm25,
  getAqiTierTheme,
} from "@/lib/calculations";
import { aqiScenarioCache, geocodeCache } from "@/lib/cache";
import {
  CITY_FALLBACK_COORDS,
  LIVE_FALLBACK_SCENARIO,
  SCENARIO_PRESETS,
} from "@/lib/presets";
import {
  AqiQuerySchema,
  GeocodingResponseSchema,
  OpenMeteoAirResponseSchema,
  OpenMeteoWeatherResponseSchema,
} from "@/lib/schemas";
import type { AirQualityScenario, HourlyAqiPoint } from "@/lib/types";

type AirData = z.infer<typeof OpenMeteoAirResponseSchema>;
type WeatherData = z.infer<typeof OpenMeteoWeatherResponseSchema>;

interface ResolvedCoords {
  lat: number;
  lon: number;
  locationName: string;
  regionLabel: string;
}

function buildFallbackForCity(cityQuery?: string): AirQualityScenario {
  const key = cityQuery?.trim().toLowerCase() ?? "";
  const matched = CITY_FALLBACK_COORDS[key];
  if (!matched) {
    const fallbackName = cityQuery
      ? `${cityQuery.slice(0, 70)} (Offline Calibrated Fallback)`
      : LIVE_FALLBACK_SCENARIO.locationName;
    return { ...LIVE_FALLBACK_SCENARIO, locationName: fallbackName.slice(0, 100) };
  }

  const ratio = matched.fallbackPm25 / 118;
  const hourlyTrend: HourlyAqiPoint[] = LIVE_FALLBACK_SCENARIO.hourlyTrend.map((pt) => {
    const scaledPm = Math.max(4, Math.round(pt.pm25 * ratio));
    return {
      ...pt,
      pm25: scaledPm,
      aqi: calculateAqiFromPm25(scaledPm),
      europeanAqi: Math.min(200, Math.round(scaledPm * 0.85)),
    };
  });
  const aqi = calculateAqiFromPm25(matched.fallbackPm25);
  const tier = getAqiTierTheme(aqi, matched.fallbackPm25);

  return {
    ...LIVE_FALLBACK_SCENARIO,
    locationName: matched.name,
    regionLabel: `${matched.region} · Offline Fallback`,
    coordinates: { lat: matched.lat, lon: matched.lon },
    aqi,
    europeanAqi: Math.min(200, Math.round(matched.fallbackPm25 * 0.85)),
    pollutants: {
      ...LIVE_FALLBACK_SCENARIO.pollutants,
      pm25: matched.fallbackPm25,
      pm10: Math.round(matched.fallbackPm25 * 1.55),
    },
    hourlyTrend,
    ventilationAnalysis: analyzeVentilationAndLockdown(hourlyTrend),
    civicAlert: tier.advisoryHeadline,
    updatedAtLabel: "Offline Calibrated City Fallback",
    source: "live-fallback",
  };
}

async function resolveCityCoordinates(
  city: string
): Promise<ResolvedCoords | NextResponse> {
  const normalizedCity = city.toLowerCase();
  const cachedGeo = geocodeCache.get(`city:${normalizedCity}`);
  if (cachedGeo) return cachedGeo;

  const searchName = normalizedCity === "delhi ncr" ? "New Delhi" : city;
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    searchName
  )}&count=1&language=en&format=json`;
  const geoRes = await fetch(geoUrl, {
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });

  if (geoRes.ok) {
    const geoParsed = GeocodingResponseSchema.safeParse(await geoRes.json());
    const first = geoParsed.success ? geoParsed.data.results?.[0] : undefined;
    if (first) {
      const resolved: ResolvedCoords = {
        lat: first.latitude,
        lon: first.longitude,
        locationName: [first.name, first.country]
          .filter(Boolean)
          .join(", ")
          .slice(0, 100),
        regionLabel: [first.admin1, "Open-Meteo Live Feed"].filter(Boolean).join(" · "),
      };
      geocodeCache.set(`city:${normalizedCity}`, resolved);
      return resolved;
    }
  }

  const fallbackMatch = CITY_FALLBACK_COORDS[normalizedCity];
  if (!fallbackMatch) {
    return NextResponse.json(
      { error: "Could not find coordinates for the requested city." },
      { status: 404 }
    );
  }
  const resolved: ResolvedCoords = {
    lat: fallbackMatch.lat,
    lon: fallbackMatch.lon,
    locationName: fallbackMatch.name,
    regionLabel: `${fallbackMatch.region} · Open-Meteo Live Feed`,
  };
  geocodeCache.set(`city:${normalizedCity}`, resolved);
  return resolved;
}

async function fetchOpenMeteoFeeds(
  lat: number,
  lon: number
): Promise<{ airData: AirData; weatherData: WeatherData | null }> {
  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,sulphur_dioxide,us_aqi,european_aqi&hourly=pm2_5,us_aqi,european_aqi&forecast_days=1&timezone=auto`;
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&hourly=wind_speed_10m&forecast_days=1&timezone=auto`;

  const [airRes, weatherRes] = await Promise.all([
    fetch(airUrl, { signal: AbortSignal.timeout(10_000), cache: "no-store" }),
    fetch(weatherUrl, { signal: AbortSignal.timeout(10_000), cache: "no-store" }),
  ]);

  if (!airRes.ok) throw new Error(`Open-Meteo air quality error: ${airRes.status}`);
  const airParsed = OpenMeteoAirResponseSchema.safeParse(await airRes.json());
  if (!airParsed.success) throw new Error("Unexpected Open-Meteo air quality schema");

  let weatherData: WeatherData | null = null;
  if (weatherRes.ok) {
    const weatherParsed = OpenMeteoWeatherResponseSchema.safeParse(
      await weatherRes.json()
    );
    if (weatherParsed.success) weatherData = weatherParsed.data;
  }
  return { airData: airParsed.data, weatherData };
}

function buildHourlyTrend(
  airData: AirData,
  weatherData: WeatherData | null,
  pm25: number,
  windKmh: number
): HourlyAqiPoint[] {
  const times = airData.hourly?.time ?? [];
  if (times.length < 24) return LIVE_FALLBACK_SCENARIO.hourlyTrend;

  const hourlyPm25 = airData.hourly?.pm2_5 ?? [];
  const hourlyAqi = airData.hourly?.us_aqi ?? [];
  const hourlyEuAqi = airData.hourly?.european_aqi ?? [];
  const hourlyWind = weatherData?.hourly?.wind_speed_10m ?? [];

  return times.slice(0, 24).map((isoTime, idx) => {
    const hPm = Math.round(hourlyPm25[idx] ?? pm25);
    const euVal = hourlyEuAqi[idx];
    const windVal = hourlyWind[idx];
    const timePart = isoTime.includes("T") ? isoTime.split("T")[1] : undefined;
    return {
      hour: timePart ? timePart.slice(0, 5) : `${String(idx).padStart(2, "0")}:00`,
      aqi: Math.round(hourlyAqi[idx] ?? calculateAqiFromPm25(hPm)),
      europeanAqi: typeof euVal === "number" ? Math.round(euVal) : undefined,
      pm25: hPm,
      windKmh: typeof windVal === "number" ? Math.round(windVal) : windKmh,
    };
  });
}

function getDominantPollutant(
  pm25: number,
  pm10: number,
  no2: number,
  o3: number
): AirQualityScenario["dominantPollutant"] {
  if (pm25 >= pm10 * 0.5) return "PM2.5";
  if (pm10 >= no2 && pm10 >= o3) return "PM10";
  return o3 >= no2 ? "O3" : "NO2";
}

function getInversionRisk(
  windKmh: number,
  humidityPct: number
): "Low" | "Moderate" | "High" | "Severe" {
  if (windKmh <= 5 && humidityPct >= 75) return "Severe";
  if (windKmh <= 8) return "High";
  return windKmh <= 14 ? "Moderate" : "Low";
}

function buildAqiPayload(
  airData: AirData,
  weatherData: WeatherData | null,
  coords: ResolvedCoords,
  hasExplicitLatLon: boolean
): AirQualityScenario {
  const cur = airData.current;
  const pm25 = Math.round(cur?.pm2_5 ?? 38);
  const pm10 = Math.round(cur?.pm10 ?? 72);
  const no2 = Math.round(cur?.nitrogen_dioxide ?? 32);
  const o3 = Math.round(cur?.ozone ?? 41);
  const coMg = Number(((cur?.carbon_monoxide ?? 600) / 1000).toFixed(1));
  const so2 = Math.round(cur?.sulphur_dioxide ?? 12);
  const aqi =
    typeof cur?.us_aqi === "number" ? Math.round(cur.us_aqi) : calculateAqiFromPm25(pm25);
  const europeanAqi =
    typeof cur?.european_aqi === "number" ? Math.round(cur.european_aqi) : undefined;
  const windKmh = Math.round(weatherData?.current?.wind_speed_10m ?? 9);
  const tempC = Math.round(weatherData?.current?.temperature_2m ?? 18);
  const humidityPct = Math.round(weatherData?.current?.relative_humidity_2m ?? 64);

  const hourlyTrend = buildHourlyTrend(airData, weatherData, pm25, windKmh);
  const tier = getAqiTierTheme(aqi, pm25);
  const locationName =
    coords.locationName ||
    (hasExplicitLatLon
      ? `Coordinates (${coords.lat.toFixed(2)}°, ${coords.lon.toFixed(2)}°)`
      : "New Delhi Live Station");

  const schoolAdvisory =
    pm25 > 120
      ? "Move physical education indoors and enforce fitted N95 masks during commute."
      : pm25 > 60
        ? "Limit prolonged vigorous outdoor sports for sensitive children."
        : "Standard outdoor schedules with routine asthma check-ins.";

  return {
    id: "live",
    shortLabel: locationName.split(",")[0] || "Live Location",
    dropdownLabel: "Live Location",
    locationName,
    regionLabel: coords.regionLabel,
    coordinates: { lat: coords.lat, lon: coords.lon },
    aqi,
    europeanAqi,
    dominantPollutant: getDominantPollutant(pm25, pm10, no2, o3),
    pollutants: { pm25, pm10, no2, o3, co: coMg, so2 },
    weather: {
      tempC,
      humidityPct,
      windKmh,
      inversionRisk: getInversionRisk(windKmh, humidityPct),
      visibilityKm: pm25 > 200 ? 0.6 : pm25 > 90 ? 2.2 : 8.5,
    },
    hourlyTrend,
    ventilationAnalysis: analyzeVentilationAndLockdown(hourlyTrend),
    civicAlert: tier.advisoryHeadline,
    schoolAdvisory,
    updatedAtLabel: `Live Open-Meteo · ${new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    })}`,
    source: "live-sensor",
  };
}

/**
 * GET /api/aqi
 * Returns hyperlocal air quality telemetry, 24-hour hourly PM2.5 curve, and safe
 * ventilation windows from Open-Meteo or calibrated demo scenario presets.
 */
export async function GET(request: Request) {
  const rateLimit = withRateLimit(request, "aqi-lookup");
  if (rateLimit instanceof NextResponse) return rateLimit;

  const { searchParams } = new URL(request.url);
  const parsed = AqiQuerySchema.safeParse({
    scenario: searchParams.get("scenario") ?? undefined,
    city: searchParams.get("city") ?? undefined,
    lat: searchParams.get("lat") ?? undefined,
    lon: searchParams.get("lon") ?? undefined,
    label: searchParams.get("label") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid AQI query parameters." }, { status: 400 });
  }

  const { scenario, city, lat, lon, label } = parsed.data;
  if (scenario && scenario !== "live" && !city && lat === undefined) {
    return NextResponse.json(SCENARIO_PRESETS[scenario]);
  }

  let coords: ResolvedCoords = {
    lat: lat ?? LIVE_FALLBACK_SCENARIO.coordinates.lat,
    lon: lon ?? LIVE_FALLBACK_SCENARIO.coordinates.lon,
    locationName: label?.trim() || "",
    regionLabel: "Open-Meteo Live Atmospheric Feed",
  };

  try {
    if (city && (lat === undefined || lon === undefined)) {
      const resolved = await resolveCityCoordinates(city);
      if (resolved instanceof NextResponse) return resolved;
      coords = resolved;
    }

    const cacheKey = `loc:${coords.lat.toFixed(2)},${coords.lon.toFixed(2)}:${(coords.locationName || "gps").toLowerCase()}`;
    const cached = aqiScenarioCache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached, { headers: { "X-Vayuguard-Cache": "HIT" } });
    }

    const { airData, weatherData } = await fetchOpenMeteoFeeds(coords.lat, coords.lon);
    const payload = buildAqiPayload(
      airData,
      weatherData,
      coords,
      lat !== undefined && lon !== undefined
    );
    aqiScenarioCache.set(cacheKey, payload);
    return NextResponse.json(payload, { headers: { "X-Vayuguard-Cache": "MISS" } });
  } catch (error) {
    console.error("Open-Meteo live AQI fetch failed, serving fallback:", error);
    return NextResponse.json(buildFallbackForCity(city));
  }
}
