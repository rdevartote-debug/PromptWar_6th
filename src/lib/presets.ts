import {
  analyzeVentilationAndLockdown,
  calculateAqiFromPm25,
} from "./calculations";
import type { AirQualityScenario, HourlyAqiPoint, ScenarioId } from "./types";

function build24HourCurve(
  hourlyPm25: number[],
  baseWind: number
): HourlyAqiPoint[] {
  return hourlyPm25.map((pm25, hourIdx) => {
    const hour = `${String(hourIdx).padStart(2, "0")}:00`;
    const windBump = hourIdx >= 12 && hourIdx <= 16 ? 5 : hourIdx <= 7 ? -1 : 0;
    return {
      hour,
      pm25,
      aqi: calculateAqiFromPm25(pm25),
      europeanAqi: Math.min(200, Math.round(pm25 * 0.85)),
      windKmh: Math.max(1, baseWind + windBump),
    };
  });
}

const DELHI_HOURLY = build24HourCurve(
  [
    284, 296, 308, 322, 336, 344, 338, 325, 312, 286, 254, 232, 218, 206, 198,
    202, 216, 238, 265, 288, 304, 316, 324, 312,
  ],
  4
);

const LAHORE_HOURLY = build24HourCurve(
  [
    236, 244, 252, 260, 268, 264, 256, 248, 238, 218, 196, 178, 165, 158, 152,
    156, 168, 188, 212, 228, 238, 246, 252, 244,
  ],
  5
);

const BENGALURU_HOURLY = build24HourCurve(
  [
    34, 35, 36, 37, 38, 41, 45, 48, 44, 39, 35, 32, 29, 27, 26, 28, 31, 35, 40,
    43, 42, 39, 37, 35,
  ],
  14
);

const LIVE_FALLBACK_HOURLY = build24HourCurve(
  [
    118, 124, 132, 141, 149, 146, 138, 129, 118, 102, 86, 72, 61, 54, 51, 55,
    64, 78, 94, 108, 116, 122, 125, 119,
  ],
  8
);

export const SCENARIO_PRESETS: Record<
  Exclude<ScenarioId, "live">,
  AirQualityScenario
> = {
  "delhi-winter-peak": {
    id: "delhi-winter-peak",
    shortLabel: "Delhi Winter Peak",
    dropdownLabel: "Delhi Winter Peak [AQI 448]",
    locationName: "New Delhi — Anand Vihar / NCR",
    regionLabel: "Indo-Gangetic Basin · GRAP Stage IV",
    coordinates: { lat: 28.6469, lon: 77.316 },
    aqi: 448,
    europeanAqi: 185,
    dominantPollutant: "PM2.5",
    pollutants: {
      pm25: 312,
      pm10: 468,
      no2: 94,
      o3: 28,
      co: 3.4,
      so2: 24,
    },
    weather: {
      tempC: 11,
      humidityPct: 84,
      windKmh: 4,
      inversionRisk: "Severe",
      visibilityKm: 0.4,
    },
    hourlyTrend: DELHI_HOURLY,
    ventilationAnalysis: analyzeVentilationAndLockdown(DELHI_HOURLY),
    civicAlert:
      "Cold winter air is holding traffic exhaust and smoke close to street level.",
    schoolAdvisory:
      "Move school sports and morning assembly indoors; run classroom air filters if available.",
    updatedAtLabel: "Simulated Winter Smog Feed",
    source: "demo-preset",
  },
  "lahore-ncr-emergency": {
    id: "lahore-ncr-emergency",
    shortLabel: "Lahore/NCR Smog Emergency",
    dropdownLabel: "Lahore/NCR Smog Emergency [AQI 385]",
    locationName: "Lahore — Gulberg & Ravi Corridor",
    regionLabel: "Punjab Airshed · Smog Red Alert",
    coordinates: { lat: 31.5204, lon: 74.3587 },
    aqi: 385,
    europeanAqi: 162,
    dominantPollutant: "PM2.5",
    pollutants: {
      pm25: 238,
      pm10: 364,
      no2: 86,
      o3: 32,
      co: 2.9,
      so2: 29,
    },
    weather: {
      tempC: 13,
      humidityPct: 79,
      windKmh: 5,
      inversionRisk: "Severe",
      visibilityKm: 0.7,
    },
    hourlyTrend: LAHORE_HOURLY,
    ventilationAnalysis: analyzeVentilationAndLockdown(LAHORE_HOURLY),
    civicAlert:
      "Thick smoke and damp winter air are creating heavy smog near the ground.",
    schoolAdvisory:
      "Keep kids indoors for recess and wear snug N95 masks on the morning school run.",
    updatedAtLabel: "Simulated Smog Emergency Feed",
    source: "demo-preset",
  },
  "bengaluru-moderate": {
    id: "bengaluru-moderate",
    shortLabel: "Bengaluru Moderate",
    dropdownLabel: "Bengaluru Moderate [AQI 112]",
    locationName: "Bengaluru — Indiranagar / Outer Ring",
    regionLabel: "Deccan Plateau · Urban Traffic Corridor",
    coordinates: { lat: 12.9716, lon: 77.5946 },
    aqi: 112,
    europeanAqi: 68,
    dominantPollutant: "PM2.5",
    pollutants: {
      pm25: 40,
      pm10: 88,
      no2: 44,
      o3: 52,
      co: 1.1,
      so2: 11,
    },
    weather: {
      tempC: 22,
      humidityPct: 62,
      windKmh: 14,
      inversionRisk: "Moderate",
      visibilityKm: 6.5,
    },
    hourlyTrend: BENGALURU_HOURLY,
    ventilationAnalysis: analyzeVentilationAndLockdown(BENGALURU_HOURLY),
    civicAlert:
      "Rush-hour traffic exhaust and road dust push up morning haze, while afternoon breezes help clear the air.",
    schoolAdvisory:
      "Regular school hours are fine; kids with asthma should keep inhalers nearby during outdoor play.",
    updatedAtLabel: "Simulated Urban Baseline Feed",
    source: "demo-preset",
  },
};

export const LIVE_FALLBACK_SCENARIO: AirQualityScenario = {
  id: "live",
  shortLabel: "Live Location",
  dropdownLabel: "Live Location",
  locationName: "Live Sensor Feed (New Delhi Reference)",
  regionLabel: "Live Local Air Feed",
  coordinates: { lat: 28.6139, lon: 77.209 },
  aqi: 186,
  europeanAqi: 108,
  dominantPollutant: "PM2.5",
  pollutants: {
    pm25: 118,
    pm10: 194,
    no2: 58,
    o3: 39,
    co: 1.9,
    so2: 16,
  },
  weather: {
    tempC: 16,
    humidityPct: 68,
    windKmh: 8,
    inversionRisk: "High",
    visibilityKm: 2.2,
  },
  hourlyTrend: LIVE_FALLBACK_HOURLY,
  ventilationAnalysis: analyzeVentilationAndLockdown(LIVE_FALLBACK_HOURLY),
  civicAlert:
    "Live local air readings are active. Switch scenarios anytime to test how your home plan adapts.",
  schoolAdvisory:
    "Keep outdoor play short during the morning rush; afternoon is safer.",
  updatedAtLabel: "Backup Local Readings",
  source: "live-fallback",
};

/**
 * Static city coordinates and offline PM2.5 baselines for quick-pick cities.
 */
export const CITY_FALLBACK_COORDS: Record<
  string,
  { name: string; region: string; lat: number; lon: number; fallbackPm25: number }
> = {
  "delhi ncr": {
    name: "Delhi NCR, India",
    region: "Indo-Gangetic Plain",
    lat: 28.6139,
    lon: 77.209,
    fallbackPm25: 218,
  },
  mumbai: {
    name: "Mumbai, India",
    region: "Konkan Coast",
    lat: 19.076,
    lon: 72.8777,
    fallbackPm25: 48,
  },
  kolkata: {
    name: "Kolkata, India",
    region: "Lower Bengal Basin",
    lat: 22.5726,
    lon: 88.3639,
    fallbackPm25: 112,
  },
  lucknow: {
    name: "Lucknow, India",
    region: "Central Gangetic Plain",
    lat: 26.8467,
    lon: 80.9462,
    fallbackPm25: 164,
  },
  london: {
    name: "London, United Kingdom",
    region: "Greater London Basin",
    lat: 51.5072,
    lon: -0.1276,
    fallbackPm25: 11,
  },
  beijing: {
    name: "Beijing, China",
    region: "North China Plain",
    lat: 39.9042,
    lon: 116.4074,
    fallbackPm25: 54,
  },
};

export const SCENARIO_OPTIONS: Array<{
  id: ScenarioId;
  label: string;
  badgeAqi?: number;
}> = [
  { id: "live", label: "Live Location" },
  {
    id: "delhi-winter-peak",
    label: "Delhi Winter Peak [AQI 448]",
    badgeAqi: 448,
  },
  {
    id: "lahore-ncr-emergency",
    label: "Lahore/NCR Smog Emergency [AQI 385]",
    badgeAqi: 385,
  },
  {
    id: "bengaluru-moderate",
    label: "Bengaluru Moderate [AQI 112]",
    badgeAqi: 112,
  },
];
