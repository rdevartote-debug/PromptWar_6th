import { sanitizePromptText } from "./schemas";
import type { AirQualityScenario, LockdownZone } from "./types";

/**
 * Formats lockdown zones into a sanitized single-line prompt summary.
 */
export function formatLockdownZonesSummary(zones: LockdownZone[]): string {
  return zones
    .map(
      (z) =>
        `${sanitizePromptText(z.startHour, 20)}-${sanitizePromptText(z.endHour, 20)} (peak ${z.peakPm25}, ${sanitizePromptText(z.reason, 160)})`
    )
    .join("; ");
}

/**
 * Extracts the compact air-quality payload expected by `/api/ai/*` endpoints.
 */
export function buildAirQualityRequestPayload(scenario: AirQualityScenario) {
  return {
    locationName: scenario.locationName,
    aqi: scenario.aqi,
    pm25: scenario.pollutants.pm25,
    pm10: scenario.pollutants.pm10,
    windKmh: scenario.weather.windKmh,
    inversionRisk: scenario.weather.inversionRisk,
    bestWindow: scenario.ventilationAnalysis.bestWindow,
    lockdownZones: scenario.ventilationAnalysis.lockdownZones,
  };
}
