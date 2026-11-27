import { NextResponse } from "next/server";
import { z } from "zod";
import {
  analyzeVentilationAndLockdown,
  calculateAqiFromPm25,
  getAqiTierTheme,
} from "@/lib/aqi";
import {
  CITY_FALLBACK_COORDS,
  LIVE_FALLBACK_SCENARIO,
  SCENARIO_PRESETS,
} from "@/lib/presets";
import type { AirQualityScenario, HourlyAqiPoint } from "@/lib/types";

const QuerySchema = z.object({
  scenario: z
    .enum([
      "live",
      "delhi-winter-peak",
      "lahore-ncr-emergency",
      "bengaluru-moderate",
    ])
    .optional(),
  city: z.string().trim().min(1).max(100).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lon: z.coerce.number().min(-180).max(180).optional(),
  label: z.string().max(120).optional(),
});

interface GeocodingResponse {
  results?: Array<{
    name: string;
    country?: string;
    admin1?: string;
    latitude: number;
    longitude: number;
  }>;
}

interface OpenMeteoAirResponse {
  current?: {
    pm2_5?: number;
    pm10?: number;
    nitrogen_dioxide?: number;
    ozone?: number;
    carbon_monoxide?: number;
    sulphur_dioxide?: number;
    us_aqi?: number;
    european_aqi?: number;
  };
  hourly?: {
    time?: string[];
    pm2_5?: Array<number | null>;
    us_aqi?: Array<number | null>;
    european_aqi?: Array<number | null>;
  };
}

interface OpenMeteoWeatherResponse {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
  };
  hourly?: {
    wind_speed_10m?: Array<number | null>;
  };
}

function buildFallbackForCity(cityQuery?: string): AirQualityScenario {
  const key = cityQuery?.trim().toLowerCase() ?? "";
  const matched = CITY_FALLBACK_COORDS[key];
  if (!matched) {
    return {
      ...LIVE_FALLBACK_SCENARIO,
      locationName: cityQuery
        ? `${cityQuery} (Offline Calibrated Fallback)`
        : LIVE_FALLBACK_SCENARIO.locationName,
    };
  }

  const ratio = matched.fallbackPm25 / 118;
  const hourlyTrend: HourlyAqiPoint[] = LIVE_FALLBACK_SCENARIO.hourlyTrend.map(
    (pt) => {
      const scaledPm = Math.max(4, Math.round(pt.pm25 * ratio));
      return {
        ...pt,
        pm25: scaledPm,
        aqi: calculateAqiFromPm25(scaledPm),
        europeanAqi: Math.min(200, Math.round(scaledPm * 0.85)),
      };
    }
  );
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

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    scenario: searchParams.get("scenario") ?? undefined,
    city: searchParams.get("city") ?? undefined,
    lat: searchParams.get("lat") ?? undefined,
    lon: searchParams.get("lon") ?? undefined,
    label: searchParams.get("label") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid AQI query parameters", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { scenario, city, lat, lon, label } = parsed.data;

  // Return preset directly if a non-live scenario was requested without city/coords override
  if (scenario && scenario !== "live" && !city && lat === undefined) {
    return NextResponse.json(SCENARIO_PRESETS[scenario]);
  }

  let targetLat = lat ?? LIVE_FALLBACK_SCENARIO.coordinates.lat;
  let targetLon = lon ?? LIVE_FALLBACK_SCENARIO.coordinates.lon;
  let resolvedLocationName = label?.trim() || "";
  let resolvedRegionLabel = "Open-Meteo Live Atmospheric Feed";

  try {
    // Resolve city name via Open-Meteo Geocoding API if city param is supplied
    if (city && (lat === undefined || lon === undefined)) {
      const normalizedCity = city.toLowerCase();
      const searchName =
        normalizedCity === "delhi ncr" ? "New Delhi" : city;

      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        searchName
      )}&count=1&language=en&format=json`;

      const geoRes = await fetch(geoUrl, {
        signal: AbortSignal.timeout(4500),
        cache: "no-store",
      });

      if (geoRes.ok) {
        const geoData = (await geoRes.json()) as GeocodingResponse;
        const first = geoData.results?.[0];
        if (first) {
          targetLat = first.latitude;
          targetLon = first.longitude;
          resolvedLocationName = [first.name, first.country]
            .filter(Boolean)
            .join(", ");
          resolvedRegionLabel = [
            first.admin1,
            "Open-Meteo Live Feed",
          ]
            .filter(Boolean)
            .join(" · ");
        } else {
          const fallbackMatch = CITY_FALLBACK_COORDS[normalizedCity];
          if (fallbackMatch) {
            targetLat = fallbackMatch.lat;
            targetLon = fallbackMatch.lon;
            resolvedLocationName = fallbackMatch.name;
            resolvedRegionLabel = `${fallbackMatch.region} · Open-Meteo Live Feed`;
          } else {
            return NextResponse.json(
              { error: `Could not geocode city "${city}"` },
              { status: 404 }
            );
          }
        }
      }
    }

    const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${targetLat}&longitude=${targetLon}&current=pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,sulphur_dioxide,us_aqi,european_aqi&hourly=pm2_5,us_aqi,european_aqi&forecast_days=1&timezone=auto`;
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${targetLat}&longitude=${targetLon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&hourly=wind_speed_10m&forecast_days=1&timezone=auto`;

    const [airRes, weatherRes] = await Promise.all([
      fetch(airUrl, { signal: AbortSignal.timeout(5000), cache: "no-store" }),
      fetch(weatherUrl, {
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      }),
    ]);

    if (!airRes.ok) {
      throw new Error(`Open-Meteo air quality error: ${airRes.status}`);
    }

    const airData = (await airRes.json()) as OpenMeteoAirResponse;
    const weatherData = weatherRes.ok
      ? ((await weatherRes.json()) as OpenMeteoWeatherResponse)
      : null;

    const pm25 = Math.round(airData.current?.pm2_5 ?? 38);
    const pm10 = Math.round(airData.current?.pm10 ?? 72);
    const no2 = Math.round(airData.current?.nitrogen_dioxide ?? 32);
    const o3 = Math.round(airData.current?.ozone ?? 41);
    const coMg = Number(
      (((airData.current?.carbon_monoxide ?? 600) as number) / 1000).toFixed(1)
    );
    const so2 = Math.round(airData.current?.sulphur_dioxide ?? 12);

    const aqi =
      typeof airData.current?.us_aqi === "number"
        ? Math.round(airData.current.us_aqi)
        : calculateAqiFromPm25(pm25);

    const europeanAqi =
      typeof airData.current?.european_aqi === "number"
        ? Math.round(airData.current.european_aqi)
        : undefined;

    const windKmh = Math.round(weatherData?.current?.wind_speed_10m ?? 9);
    const tempC = Math.round(weatherData?.current?.temperature_2m ?? 18);
    const humidityPct = Math.round(
      weatherData?.current?.relative_humidity_2m ?? 64
    );

    const times = airData.hourly?.time ?? [];
    const hourlyPm25 = airData.hourly?.pm2_5 ?? [];
    const hourlyAqi = airData.hourly?.us_aqi ?? [];
    const hourlyEuAqi = airData.hourly?.european_aqi ?? [];
    const hourlyWind = weatherData?.hourly?.wind_speed_10m ?? [];

    const hourlyTrend: HourlyAqiPoint[] =
      times.length >= 24
        ? times.slice(0, 24).map((isoTime, idx) => {
            const hPm = Math.round(hourlyPm25[idx] ?? pm25);
            const hAqi = Math.round(
              hourlyAqi[idx] ?? calculateAqiFromPm25(hPm)
            );
            const hEu =
              typeof hourlyEuAqi[idx] === "number"
                ? Math.round(hourlyEuAqi[idx] as number)
                : undefined;
            const hWind =
              typeof hourlyWind[idx] === "number"
                ? Math.round(hourlyWind[idx] as number)
                : windKmh;
            const hourLabel = isoTime.includes("T")
              ? isoTime.split("T")[1].slice(0, 5)
              : `${String(idx).padStart(2, "0")}:00`;
            return {
              hour: hourLabel,
              aqi: hAqi,
              europeanAqi: hEu,
              pm25: hPm,
              windKmh: hWind,
            };
          })
        : LIVE_FALLBACK_SCENARIO.hourlyTrend;

    const ventilationAnalysis = analyzeVentilationAndLockdown(hourlyTrend);
    const tier = getAqiTierTheme(aqi, pm25);

    const inversionRisk =
      windKmh <= 5 && humidityPct >= 75
        ? "Severe"
        : windKmh <= 8
          ? "High"
          : windKmh <= 14
            ? "Moderate"
            : "Low";

    const dominantPollutant: AirQualityScenario["dominantPollutant"] =
      pm25 >= pm10 * 0.5
        ? "PM2.5"
        : pm10 >= no2 && pm10 >= o3
          ? "PM10"
          : o3 >= no2
            ? "O3"
            : "NO2";

    const locationName =
      resolvedLocationName ||
      (lat !== undefined && lon !== undefined
        ? `Coordinates (${targetLat.toFixed(2)}°, ${targetLon.toFixed(2)}°)`
        : "New Delhi Live Station");

    const payload: AirQualityScenario = {
      id: "live",
      shortLabel: locationName.split(",")[0] || "Live Location",
      dropdownLabel: "Live Location",
      locationName,
      regionLabel: resolvedRegionLabel,
      coordinates: { lat: targetLat, lon: targetLon },
      aqi,
      europeanAqi,
      dominantPollutant,
      pollutants: {
        pm25,
        pm10,
        no2,
        o3,
        co: coMg,
        so2,
      },
      weather: {
        tempC,
        humidityPct,
        windKmh,
        inversionRisk,
        visibilityKm: pm25 > 200 ? 0.6 : pm25 > 90 ? 2.2 : 8.5,
      },
      hourlyTrend,
      ventilationAnalysis,
      civicAlert: tier.advisoryHeadline,
      schoolAdvisory:
        pm25 > 120
          ? "Move physical education indoors and enforce fitted N95 masks during commute."
          : pm25 > 60
            ? "Limit prolonged vigorous outdoor sports for sensitive children."
            : "Standard outdoor schedules with routine asthma check-ins.",
      updatedAtLabel: `Live Open-Meteo · ${new Date().toLocaleTimeString(
        "en-IN",
        {
          hour: "2-digit",
          minute: "2-digit",
        }
      )}`,
      source: "live-sensor",
    };

    return NextResponse.json(payload);
  } catch {
    return NextResponse.json(buildFallbackForCity(city));
  }
}
