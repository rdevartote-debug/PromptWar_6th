import type {
  AqiSeverity,
  AqiTierTheme,
  HourlyAqiPoint,
  VentilationAnalysis,
} from "./types";

/**
 * Maps raw PM2.5 (µg/m³) into the 5 Atmospheric Civic Tech Health Risk Tiers:
 * Good (Emerald), Moderate (Amber), Poor (Orange), Very Poor (Rose/Crimson), Severe+ (Deep Plum).
 */
export function getHealthRiskSeverityFromPm25(pm25: number): AqiSeverity {
  if (pm25 <= 30) return "good";
  if (pm25 <= 60) return "moderate";
  if (pm25 <= 120) return "poor";
  if (pm25 <= 250) return "very-poor";
  return "severe-plus";
}

/**
 * Fallback AQI-based severity mapper when PM2.5 isn't passed directly.
 */
export function getAqiSeverity(aqi: number): AqiSeverity {
  if (aqi <= 50) return "good";
  if (aqi <= 150) return "moderate";
  if (aqi <= 250) return "poor";
  if (aqi <= 400) return "very-poor";
  return "severe-plus";
}

export const AQI_TIER_THEMES: Record<AqiSeverity, AqiTierTheme> = {
  good: {
    severity: "good",
    label: "Good",
    rangeLabel: "0–50",
    pm25RangeLabel: "0–30 µg/m³",
    accentHex: "#059669",
    barClass: "bg-emerald-600",
    pillBgClass: "bg-emerald-50",
    pillTextClass: "text-emerald-900",
    pillBorderClass: "border-emerald-200",
    dotClass: "bg-emerald-500",
    advisoryHeadline:
      "Clean atmospheric dispersion across local monitoring stations; minimal respiratory burden.",
    maskGuidance: "No respiratory mask required for routine outdoor activity.",
    ventilationGuidance:
      "Natural cross-ventilation recommended throughout the day.",
  },
  moderate: {
    severity: "moderate",
    label: "Moderate",
    rangeLabel: "51–150",
    pm25RangeLabel: "31–60 µg/m³",
    accentHex: "#D97706",
    barClass: "bg-amber-500",
    pillBgClass: "bg-amber-50",
    pillTextClass: "text-amber-950",
    pillBorderClass: "border-amber-300",
    dotClass: "bg-amber-500",
    advisoryHeadline:
      "Elevated fine particulates; sensitive groups should pace outdoor exertion near busy roads.",
    maskGuidance: "Keep N95/FFP2 masks handy near arterial traffic corridors.",
    ventilationGuidance:
      "Ventilate indoors during the afternoon mixing window when boundary turbulence peaks.",
  },
  poor: {
    severity: "poor",
    label: "Poor",
    rangeLabel: "151–250",
    pm25RangeLabel: "61–120 µg/m³",
    accentHex: "#EA580C",
    barClass: "bg-orange-600",
    pillBgClass: "bg-orange-50",
    pillTextClass: "text-orange-950",
    pillBorderClass: "border-orange-300",
    dotClass: "bg-orange-500",
    advisoryHeadline:
      "Unhealthy boundary-layer buildup; reduce prolonged outdoor exposure and protect children & seniors.",
    maskGuidance:
      "Wear a fitted N95/KN95 respirator for commutes and outdoor walks.",
    ventilationGuidance:
      "Keep windows sealed during morning/evening peaks; run HEPA filtration on medium.",
  },
  "very-poor": {
    severity: "very-poor",
    label: "Very Poor",
    rangeLabel: "251–400",
    pm25RangeLabel: "121–250 µg/m³",
    accentHex: "#E11D48",
    barClass: "bg-rose-600",
    pillBgClass: "bg-rose-50",
    pillTextClass: "text-rose-950",
    pillBorderClass: "border-rose-300",
    dotClass: "bg-rose-600",
    advisoryHeadline:
      "Smog emergency conditions; avoid outdoor exercise and enforce indoor clean-air zones.",
    maskGuidance:
      "Strict N95/FFP2 seal mandatory outdoors; avoid valved masks in shared spaces.",
    ventilationGuidance:
      "Seal door/window gaps; operate HEPA purifiers continuously on high.",
  },
  "severe-plus": {
    severity: "severe-plus",
    label: "Severe+",
    rangeLabel: "401+",
    pm25RangeLabel: "251+ µg/m³",
    accentHex: "#5B184B",
    barClass: "bg-[#5B184B]",
    pillBgClass: "bg-[#FBF3F9]",
    pillTextClass: "text-[#4A103D]",
    pillBorderClass: "border-[#D4A5C7]",
    dotClass: "bg-[#5B184B]",
    advisoryHeadline:
      "Extreme winter inversion trap; remain indoors with active filtration and avoid morning/night exposure.",
    maskGuidance: "N95/N99 respirator required for any essential outdoor transit.",
    ventilationGuidance:
      "Full indoor airlock protocol; disable fresh-air intake and run HEPA max.",
  },
};

export function getAqiTierTheme(aqi: number, pm25?: number): AqiTierTheme {
  const severity =
    typeof pm25 === "number"
      ? getHealthRiskSeverityFromPm25(pm25)
      : getAqiSeverity(aqi);
  return AQI_TIER_THEMES[severity];
}

/**
 * Estimates US/NAQI-aligned AQI from PM2.5 (µg/m³) using piecewise linear breakpoints.
 */
export function calculateAqiFromPm25(pm25: number): number {
  const clamped = Math.max(0, pm25);
  const breakpoints: Array<[number, number, number, number]> = [
    [0, 12.0, 0, 50],
    [12.1, 35.4, 51, 100],
    [35.5, 55.4, 101, 150],
    [55.5, 150.4, 151, 200],
    [150.5, 250.4, 201, 300],
    [250.5, 350.4, 301, 400],
    [350.5, 500.4, 401, 500],
  ];

  for (const [cLow, cHigh, iLow, iHigh] of breakpoints) {
    if (clamped <= cHigh) {
      return Math.round(
        ((iHigh - iLow) / (cHigh - cLow)) * (clamped - cLow) + iLow
      );
    }
  }
  return Math.min(999, Math.round(500 + (clamped - 500.4) * 0.5));
}

/**
 * Approximate cigarette-equivalent PM2.5 inhalation burden per 24h (~22 µg/m³ = 1 cig/day).
 */
export function getCigaretteEquivalentNumber(pm25: number): number {
  return Number(Math.max(0, pm25 / 22).toFixed(1));
}

export function getCigaretteEquivalent(pm25: number): string {
  return getCigaretteEquivalentNumber(pm25).toFixed(1);
}

/**
 * Analyzes a 24-hour hourly PM2.5 series to find:
 * 1. Best Ventilation Window (lowest contiguous 3-hour rolling PM2.5 window)
 * 2. Peak Smog Lockdown Zones (thermal inversion trap intervals with high PM2.5)
 */
export function analyzeVentilationAndLockdown(
  hourly: HourlyAqiPoint[]
): VentilationAnalysis {
  if (hourly.length < 4) {
    return {
      bestWindow: { startHour: "13:00", endHour: "16:00", avgPm25: 40 },
      lockdownZones: [
        {
          startHour: "04:00",
          endHour: "08:00",
          peakPm25: 120,
          reason: "Morning Thermal Inversion",
        },
      ],
    };
  }

  // Find lowest 3-hour rolling average for Best Ventilation Window
  let bestStartIdx = 0;
  let bestAvg = Infinity;
  const windowSpan = Math.min(3, hourly.length - 1);

  for (let i = 0; i <= hourly.length - windowSpan - 1; i++) {
    let sum = 0;
    for (let j = 0; j < windowSpan; j++) {
      sum += hourly[i + j].pm25;
    }
    const avg = sum / windowSpan;
    if (avg < bestAvg) {
      bestAvg = avg;
      bestStartIdx = i;
    }
  }

  const bestWindow = {
    startHour: hourly[bestStartIdx].hour,
    endHour: hourly[Math.min(hourly.length - 1, bestStartIdx + windowSpan)].hour,
    avgPm25: Math.round(bestAvg),
  };

  // Identify lockdown zones: hours >= 82% of peak PM2.5 (and above moderate threshold or top spikes)
  const values = hourly.map((h) => h.pm25);
  const maxPm = Math.max(...values);
  const minPm = Math.min(...values);
  const threshold = Math.max(minPm + (maxPm - minPm) * 0.68, 45);

  const zones: VentilationAnalysis["lockdownZones"] = [];
  let currentStart: number | null = null;
  let currentPeak = 0;

  for (let i = 0; i < hourly.length; i++) {
    const isHigh = hourly[i].pm25 >= threshold;
    if (isHigh) {
      if (currentStart === null) {
        currentStart = i;
        currentPeak = hourly[i].pm25;
      } else {
        currentPeak = Math.max(currentPeak, hourly[i].pm25);
      }
    } else if (currentStart !== null) {
      zones.push({
        startHour: hourly[currentStart].hour,
        endHour: hourly[i].hour,
        peakPm25: Math.round(currentPeak),
        reason:
          currentStart < 11 ? "Morning Inversion Trap" : "Nocturnal Smog Buildup",
      });
      currentStart = null;
      currentPeak = 0;
    }
  }

  if (currentStart !== null) {
    zones.push({
      startHour: hourly[currentStart].hour,
      endHour: hourly[hourly.length - 1].hour,
      peakPm25: Math.round(currentPeak),
      reason:
        currentStart < 11 ? "Morning Inversion Trap" : "Nocturnal Smog Buildup",
    });
  }

  return {
    bestWindow,
    lockdownZones: zones.slice(0, 2),
  };
}
