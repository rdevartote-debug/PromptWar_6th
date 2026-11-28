import {
  AQI_SEVERITY_THRESHOLDS,
  AQI_TIER_THEMES,
  CARS_OFF_ROAD_PER_HOME_RATIO,
  CIGARETTE_PM25_DIVISOR,
  COLLECTIVE_BENCHMARK_HOMES,
  COLLECTIVE_MAX_HOUSEHOLDS,
  COLLECTIVE_MIN_HOUSEHOLDS,
  DAILY_CO2_SAVED_KG_PER_HOME,
  DAILY_TAILPIPE_PM25_SAVED_GRAMS_PER_HOME,
  DEFAULT_INDOOR_INFILTRATION_PERCENT,
  INDOOR_GAUGE_MAX_AQI,
  LOCKDOWN_PM25_MIN_FLOOR,
  MAX_EXPOSURE_REDUCTION_CAP_PERCENT,
  MIN_INDOOR_PM25_FLOOR,
  PM25_AQI_BREAKPOINTS,
  PM25_RISK_THRESHOLDS,
  ROUTINE_SCORE_BASELINE,
  ROUTINE_SCORE_SWAP_BONUS_MAX,
  VENTILATION_WINDOW_HOURS,
} from "./constants";
import type {
  AqiSeverity,
  AqiTierTheme,
  CollectiveImpactMetrics,
  DailyRoutineImpactSummary,
  HourlyAqiPoint,
  IaqHack,
  IndoorSimulationResult,
  LockdownZone,
  LowEmissionSwap,
  VentilationAnalysis,
} from "./types";

/**
 * Maps raw PM2.5 concentration (µg/m³) into one of the five VayuGuard severity tiers.
 */
export function getHealthRiskSeverityFromPm25(pm25: number): AqiSeverity {
  if (pm25 <= PM25_RISK_THRESHOLDS.goodMax) return "good";
  if (pm25 <= PM25_RISK_THRESHOLDS.moderateMax) return "moderate";
  if (pm25 <= PM25_RISK_THRESHOLDS.poorMax) return "poor";
  if (pm25 <= PM25_RISK_THRESHOLDS.veryPoorMax) return "very-poor";
  return "severe-plus";
}

/**
 * Fallback AQI-to-severity classifier when raw PM2.5 is unavailable.
 */
export function getAqiSeverity(aqi: number): AqiSeverity {
  if (aqi <= AQI_SEVERITY_THRESHOLDS.goodMax) return "good";
  if (aqi <= AQI_SEVERITY_THRESHOLDS.moderateMax) return "moderate";
  if (aqi <= AQI_SEVERITY_THRESHOLDS.poorMax) return "poor";
  if (aqi <= AQI_SEVERITY_THRESHOLDS.veryPoorMax) return "very-poor";
  return "severe-plus";
}

/**
 * Resolves the Atmospheric Civic Tech theme tokens and plain-English advisories
 * for an AQI reading (preferring raw PM2.5 when available).
 */
export function getAqiTierTheme(aqi: number, pm25?: number): AqiTierTheme {
  const severity =
    typeof pm25 === "number"
      ? getHealthRiskSeverityFromPm25(pm25)
      : getAqiSeverity(aqi);
  return AQI_TIER_THEMES[severity];
}

/**
 * Converts PM2.5 (µg/m³) into a composite US EPA-aligned AQI using piecewise linear interpolation.
 */
export function calculateAqiFromPm25(pm25: number): number {
  const clamped = Math.max(0, pm25);

  for (const [cLow, cHigh, iLow, iHigh] of PM25_AQI_BREAKPOINTS) {
    if (clamped <= cHigh) {
      return Math.round(
        ((iHigh - iLow) / (cHigh - cLow)) * (clamped - cLow) + iLow
      );
    }
  }
  return Math.min(999, Math.round(500 + (clamped - 500.4) * 0.5));
}

/**
 * Returns the 24-hour cigarette-equivalent inhalation burden (~22 µg/m³ PM2.5 = 1 cig/day).
 */
export function getCigaretteEquivalentNumber(pm25: number): number {
  return Number(Math.max(0, pm25 / CIGARETTE_PM25_DIVISOR).toFixed(1));
}

/**
 * Returns the formatted 1-decimal cigarette-equivalent inhalation burden string.
 */
export function getCigaretteEquivalent(pm25: number): string {
  return getCigaretteEquivalentNumber(pm25).toFixed(1);
}

/**
 * Scans a 24-hour hourly PM2.5 curve to detect:
 * 1. The safest contiguous 3-hour airing window ("Best Time to Open Windows").
 * 2. Up to 2 high-pollution peak windows ("Peak Smog — Stay Indoors").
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
          reason: "Cold morning air traps smog low",
        },
      ],
    };
  }

  let bestStartIdx = 0;
  let bestAvg = Infinity;
  const windowSpan = Math.min(VENTILATION_WINDOW_HOURS, hourly.length - 1);

  for (let i = 0; i <= hourly.length - windowSpan - 1; i++) {
    let sum = 0;
    for (let j = 0; j < windowSpan; j++) {
      const point = hourly[i + j];
      if (point) {
        sum += point.pm25;
      }
    }
    const avg = sum / windowSpan;
    if (avg < bestAvg) {
      bestAvg = avg;
      bestStartIdx = i;
    }
  }

  const startPoint = hourly[bestStartIdx];
  const endPoint = hourly[Math.min(hourly.length - 1, bestStartIdx + windowSpan)];

  const bestWindow = {
    startHour: startPoint?.hour ?? "13:00",
    endHour: endPoint?.hour ?? "16:00",
    avgPm25: Math.round(bestAvg),
  };

  const values = hourly.map((h) => h.pm25);
  const maxPm = Math.max(...values);
  const minPm = Math.min(...values);
  const threshold = Math.max(
    minPm + (maxPm - minPm) * 0.68,
    LOCKDOWN_PM25_MIN_FLOOR
  );

  const zones: LockdownZone[] = [];
  let currentStart: number | null = null;
  let currentPeak = 0;

  for (let i = 0; i < hourly.length; i++) {
    const point = hourly[i];
    if (!point) continue;

    if (point.pm25 >= threshold) {
      if (currentStart === null) {
        currentStart = i;
        currentPeak = point.pm25;
      } else {
        currentPeak = Math.max(currentPeak, point.pm25);
      }
    } else if (currentStart !== null) {
      const zoneStart = hourly[currentStart];
      zones.push({
        startHour: zoneStart?.hour ?? "04:00",
        endHour: point.hour,
        peakPm25: Math.round(currentPeak),
        reason:
          currentStart < 11
            ? "Cold morning air traps smog low"
            : "Cold night air traps smoke",
      });
      currentStart = null;
      currentPeak = 0;
    }
  }

  if (currentStart !== null) {
    const zoneStart = hourly[currentStart];
    const zoneEnd = hourly[hourly.length - 1];
    zones.push({
      startHour: zoneStart?.hour ?? "19:00",
      endHour: zoneEnd?.hour ?? "23:00",
      peakPm25: Math.round(currentPeak),
      reason:
        currentStart < 11
          ? "Cold morning air traps smog low"
          : "Cold night air traps smoke",
    });
  }

  return {
    bestWindow,
    lockdownZones: zones.slice(0, 2),
  };
}

/**
 * Computes simulated indoor PM2.5, AQI, percentage drop, and gauge width
 * from outdoor PM2.5, infiltration ratio, and toggled indoor hacks.
 */
export function simulateIndoorAirQuality(
  outdoorPm25: number,
  appliedHacks: IaqHack[],
  infiltrationBaselinePercent: number = DEFAULT_INDOOR_INFILTRATION_PERCENT
): IndoorSimulationResult {
  const infiltrationRate = infiltrationBaselinePercent / 100;
  const baselineIndoorPm25 = Math.max(
    MIN_INDOOR_PM25_FLOOR,
    Math.round(outdoorPm25 * infiltrationRate)
  );
  const baselineIndoorAqi = calculateAqiFromPm25(baselineIndoorPm25);

  const residualFraction = appliedHacks.reduce(
    (acc, hack) => acc * (1 - hack.indoorReductionPercent / 100),
    1
  );

  const simulatedIndoorPm25 = Math.max(
    MIN_INDOOR_PM25_FLOOR,
    Math.round(baselineIndoorPm25 * residualFraction)
  );
  const simulatedIndoorAqi = calculateAqiFromPm25(simulatedIndoorPm25);

  const totalDropPercent =
    baselineIndoorPm25 > 0
      ? Math.round(
          ((baselineIndoorPm25 - simulatedIndoorPm25) / baselineIndoorPm25) *
            100
        )
      : 0;

  const gaugeWidthPercent = Math.min(
    100,
    Math.max(4, Math.round((simulatedIndoorAqi / INDOOR_GAUGE_MAX_AQI) * 100))
  );

  return {
    baselineIndoorPm25,
    baselineIndoorAqi,
    simulatedIndoorPm25,
    simulatedIndoorAqi,
    totalDropPercent,
    gaugeWidthPercent,
  };
}

/**
 * Aggregates daily CO₂, PM2.5, personal exposure reduction, and Clean Air Score
 * from the user's committed Sustainable Swaps.
 */
export function computeDailyRoutineImpact(
  allSwaps: LowEmissionSwap[],
  checkedSwapIds: string[]
): DailyRoutineImpactSummary {
  const committed = allSwaps.filter((s) => checkedSwapIds.includes(s.id));

  const totalCo2SavedKg = committed.reduce(
    (sum, s) => sum + s.directImpactMetrics.co2SavedKg,
    0
  );
  const totalPm25AvoidedGrams = committed.reduce(
    (sum, s) => sum + s.directImpactMetrics.pm25AvoidedGrams,
    0
  );
  const totalExposureReducedPercent = Math.min(
    MAX_EXPOSURE_REDUCTION_CAP_PERCENT,
    committed.reduce(
      (sum, s) => sum + s.directImpactMetrics.personalExposureReductionPercent,
      0
    )
  );

  const cleanAirScore =
    allSwaps.length > 0
      ? Math.round(
          ROUTINE_SCORE_BASELINE +
            (committed.length / allSwaps.length) * ROUTINE_SCORE_SWAP_BONUS_MAX
        )
      : ROUTINE_SCORE_BASELINE;

  return {
    totalCo2SavedKg,
    totalPm25AvoidedGrams,
    totalExposureReducedPercent,
    cleanAirScore,
    committedCount: committed.length,
  };
}

/**
 * Computes weekly neighborhood-scale tailpipe PM2.5, CO₂ avoided, and equivalent
 * daily vehicles removed when N participating households adopt daily low-emission swaps.
 */
export function computeCollectiveImpact(
  households: number
): CollectiveImpactMetrics {
  const clamped = Math.max(
    COLLECTIVE_MIN_HOUSEHOLDS,
    Math.min(COLLECTIVE_MAX_HOUSEHOLDS, Math.round(households))
  );

  const calcPm25Kg = (n: number) =>
    Number(
      ((n * DAILY_TAILPIPE_PM25_SAVED_GRAMS_PER_HOME * 7) / 1000).toFixed(1)
    );
  const calcCo2Tons = (n: number) =>
    Number(((n * DAILY_CO2_SAVED_KG_PER_HOME * 7) / 1000).toFixed(1));

  const [tierLow, tierMid, tierHigh] = COLLECTIVE_BENCHMARK_HOMES;

  const chartSeries = [
    {
      tier: `${tierLow} Homes`,
      pm25KgWeek: calcPm25Kg(tierLow),
      co2TonsWeek: calcCo2Tons(tierLow),
    },
    {
      tier: `Selected (${clamped})`,
      pm25KgWeek: calcPm25Kg(clamped),
      co2TonsWeek: calcCo2Tons(clamped),
      isSelected: true,
    },
    {
      tier: `${tierMid.toLocaleString()} Homes`,
      pm25KgWeek: calcPm25Kg(tierMid),
      co2TonsWeek: calcCo2Tons(tierMid),
    },
    {
      tier: `${tierHigh.toLocaleString()} Homes`,
      pm25KgWeek: calcPm25Kg(tierHigh),
      co2TonsWeek: calcCo2Tons(tierHigh),
    },
  ];

  return {
    households: clamped,
    weeklyTailpipePm25Kg: calcPm25Kg(clamped),
    weeklyCo2Tons: calcCo2Tons(clamped),
    equivalentCarsOffRoad: Math.round(clamped * CARS_OFF_ROAD_PER_HOME_RATIO),
    chartSeries,
  };
}
