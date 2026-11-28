import { describe, expect, it } from "vitest";
import {
  analyzeVentilationAndLockdown,
  calculateAqiFromPm25,
  computeCollectiveImpact,
  computeDailyRoutineImpact,
  getAqiSeverity,
  getAqiTierTheme,
  getCigaretteEquivalent,
  getCigaretteEquivalentNumber,
  getHealthRiskSeverityFromPm25,
  simulateIndoorAirQuality,
} from "@/lib/calculations";
import type { HourlyAqiPoint, IaqHack, LowEmissionSwap } from "@/lib/types";

describe("AQI & PM2.5 severity tier classification", () => {
  it("classifies exact PM2.5 risk tier boundaries", () => {
    expect(getHealthRiskSeverityFromPm25(0)).toBe("good");
    expect(getHealthRiskSeverityFromPm25(30)).toBe("good");
    expect(getHealthRiskSeverityFromPm25(30.1)).toBe("moderate");
    expect(getHealthRiskSeverityFromPm25(60)).toBe("moderate");
    expect(getHealthRiskSeverityFromPm25(61)).toBe("poor");
    expect(getHealthRiskSeverityFromPm25(120)).toBe("poor");
    expect(getHealthRiskSeverityFromPm25(121)).toBe("very-poor");
    expect(getHealthRiskSeverityFromPm25(250)).toBe("very-poor");
    expect(getHealthRiskSeverityFromPm25(251)).toBe("severe-plus");
  });

  it("classifies fallback composite AQI tier boundaries including extreme AQI 500+", () => {
    expect(getAqiSeverity(-10)).toBe("good");
    expect(getAqiSeverity(50)).toBe("good");
    expect(getAqiSeverity(150)).toBe("moderate");
    expect(getAqiSeverity(250)).toBe("poor");
    expect(getAqiSeverity(400)).toBe("very-poor");
    expect(getAqiSeverity(520)).toBe("severe-plus");
  });

  it("prefers PM2.5 when resolving theme tokens and falls back to AQI cleanly", () => {
    expect(getAqiTierTheme(420, 20).severity).toBe("good");
    expect(getAqiTierTheme(520).severity).toBe("severe-plus");
    expect(getAqiTierTheme(112, 40).label).toBe("Moderate");
  });
});

describe("AQI conversion & cigarette equivalence", () => {
  it("converts PM2.5 to US EPA AQI cleanly including negative, zero, and 500+ edge cases", () => {
    expect(calculateAqiFromPm25(-5)).toBe(0);
    expect(calculateAqiFromPm25(0)).toBe(0);
    expect(calculateAqiFromPm25(12)).toBe(50);
    expect(calculateAqiFromPm25(35.4)).toBe(100);
    expect(calculateAqiFromPm25(250.4)).toBe(300);
    expect(calculateAqiFromPm25(600)).toBe(550);
    expect(calculateAqiFromPm25(2000)).toBe(999);
  });

  it("computes cigarette equivalence with zero and negative clamping", () => {
    expect(getCigaretteEquivalentNumber(-15)).toBe(0);
    expect(getCigaretteEquivalentNumber(0)).toBe(0);
    expect(getCigaretteEquivalent(22)).toBe("1.0");
    expect(getCigaretteEquivalent(110)).toBe("5.0");
    expect(getCigaretteEquivalent(312)).toBe("14.2");
  });
});

describe("Ventilation window & lockdown analyzer", () => {
  it("returns safe default bounds when hourly curve has fewer than 4 points", () => {
    const shortAnalysis = analyzeVentilationAndLockdown([
      { hour: "00:00", pm25: 100, aqi: 174 },
    ]);
    expect(shortAnalysis.bestWindow.startHour).toBe("13:00");
    expect(shortAnalysis.bestWindow.endHour).toBe("16:00");
    expect(shortAnalysis.lockdownZones.length).toBeGreaterThan(0);
  });

  it("identifies lowest contiguous 3-hour window and morning/evening lockdown peaks", () => {
    const hourly: HourlyAqiPoint[] = Array.from({ length: 24 }, (_, h) => {
      const hour = `${String(h).padStart(2, "0")}:00`;
      // Peak around 05:00-08:00 and 20:00-23:00; cleanest around 13:00-16:00
      const pm25 =
        h >= 13 && h <= 15
          ? 40
          : h >= 5 && h <= 8
            ? 240
            : h >= 20
              ? 220
              : 120;
      return { hour, pm25, aqi: calculateAqiFromPm25(pm25) };
    });

    const result = analyzeVentilationAndLockdown(hourly);
    expect(result.bestWindow.startHour).toBe("13:00");
    expect(result.bestWindow.endHour).toBe("16:00");
    expect(result.bestWindow.avgPm25).toBe(40);
    expect(result.lockdownZones.length).toBe(2);
    expect(result.lockdownZones[0]?.startHour).toBe("05:00");
  });
});

describe("Indoor infiltration & daily/collective impact calculators", () => {
  const sampleHacks: IaqHack[] = [
    {
      id: "h1",
      room: "Living Room",
      title: "Damp towel door seal",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0",
      stepByStep: ["Roll towel", "Press along door bottom"],
      targetPollutant: "PM2.5",
      indoorReductionPercent: 20,
      impactExplanation: "Cuts outside smoke",
      environmentalBenefit: "Saves heating energy",
    },
    {
      id: "h2",
      room: "Bedroom",
      title: "Box fan MERV-13 filter",
      difficulty: "Low-Cost DIY",
      estimatedCost: "₹1,200",
      stepByStep: ["Tape filters", "Run medium"],
      targetPollutant: "PM2.5",
      indoorReductionPercent: 50,
      impactExplanation: "Traps fine smoke",
      environmentalBenefit: "Reuses standard fan",
    },
  ];

  it("computes baseline 65% infiltration and multiplicative compound reductions with floor clamping", () => {
    const base = simulateIndoorAirQuality(200, []);
    expect(base.baselineIndoorPm25).toBe(130);
    expect(base.simulatedIndoorPm25).toBe(130);
    expect(base.totalDropPercent).toBe(0);

    const combined = simulateIndoorAirQuality(200, sampleHacks);
    // 130 * (1 - 0.2) * (1 - 0.5) = 52
    expect(combined.simulatedIndoorPm25).toBe(52);
    expect(combined.simulatedIndoorAqi).toBe(calculateAqiFromPm25(52));
    expect(combined.totalDropPercent).toBe(60);

    const floorEdge = simulateIndoorAirQuality(0, sampleHacks);
    expect(floorEdge.baselineIndoorPm25).toBe(4);
    expect(floorEdge.simulatedIndoorPm25).toBe(4);
  });

  it("aggregates daily routine swaps and clamps exposure reduction at 90%", () => {
    const swaps: LowEmissionSwap[] = [
      {
        id: "s1",
        category: "Transit",
        currentHabit: "Drive",
        sustainableAlternative: "Metro",
        directImpactMetrics: {
          co2SavedKg: 3.5,
          pm25AvoidedGrams: 5.0,
          personalExposureReductionPercent: 55,
        },
        whyItMatters: "Avoids traffic exhaust",
      },
      {
        id: "s2",
        category: "Kitchen",
        currentHabit: "Open flame",
        sustainableAlternative: "Lid + exhaust",
        directImpactMetrics: {
          co2SavedKg: 1.5,
          pm25AvoidedGrams: 3.0,
          personalExposureReductionPercent: 50,
        },
        whyItMatters: "Captures NO2",
      },
    ];

    const half = computeDailyRoutineImpact(swaps, ["s1"]);
    expect(half.committedCount).toBe(1);
    expect(half.totalCo2SavedKg).toBe(3.5);
    expect(half.cleanAirScore).toBe(70);

    const full = computeDailyRoutineImpact(swaps, ["s1", "s2"]);
    expect(full.totalExposureReducedPercent).toBe(90);
    expect(full.cleanAirScore).toBe(100);
  });

  it("clamps collective multiplier households between 10 and 5000", () => {
    const low = computeCollectiveImpact(-100);
    expect(low.households).toBe(10);

    const mid = computeCollectiveImpact(1000);
    expect(mid.households).toBe(1000);
    expect(mid.weeklyCo2Tons).toBe(29.4);
    expect(mid.weeklyTailpipePm25Kg).toBe(36.4);
    expect(mid.equivalentCarsOffRoad).toBe(650);
    expect(mid.chartSeries).toHaveLength(4);

    const high = computeCollectiveImpact(20000);
    expect(high.households).toBe(5000);
  });
});
