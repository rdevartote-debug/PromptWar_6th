import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IndoorAirLabView } from "@/components/IndoorAirLabView";
import { VayuGuardDataProvider } from "@/components/VayuGuardDataContext";
import { analyzeVentilationAndLockdown, calculateAqiFromPm25 } from "@/lib/calculations";
import { DEFAULT_FAMILY_PROFILE } from "@/lib/profile";
import type { AirQualityScenario, IaqHacksResponse } from "@/lib/types";

function makeTestScenario(pm25: number): AirQualityScenario {
  const hourly = Array.from({ length: 24 }, (_, idx) => ({
    hour: `${String(idx).padStart(2, "0")}:00`,
    pm25,
    aqi: calculateAqiFromPm25(pm25),
  }));
  return {
    id: "delhi-winter-peak",
    shortLabel: "Test City",
    dropdownLabel: "Test City [AQI 250]",
    locationName: "Test City Metro",
    regionLabel: "Test Basin",
    coordinates: { lat: 28.61, lon: 77.2 },
    aqi: calculateAqiFromPm25(pm25),
    dominantPollutant: "PM2.5",
    pollutants: {
      pm25,
      pm10: Math.round(pm25 * 1.5),
      no2: 60,
      o3: 32,
      co: 2.1,
      so2: 18,
    },
    weather: {
      tempC: 12,
      humidityPct: 80,
      windKmh: 4,
      inversionRisk: "Severe",
      visibilityKm: 0.8,
    },
    hourlyTrend: hourly,
    ventilationAnalysis: analyzeVentilationAndLockdown(hourly),
    civicAlert: "Heavy smog alert.",
    schoolAdvisory: "Stay indoors.",
    updatedAtLabel: "Test Snapshot",
    source: "demo-preset",
  };
}

const mockHacksPayload: IaqHacksResponse = {
  summary: "Test indoor hacks summary.",
  infiltrationBaselinePercent: 65,
  source: "demo-fallback",
  generatedAt: "2026-01-15T10:00:00Z",
  hacks: [
    {
      id: "hack-door-seal",
      room: "Living Room",
      title: "Block Door Gaps with Damp Towels",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0",
      stepByStep: [
        "Roll a damp towel cleanly.",
        "Press firmly along the door gap.",
      ],
      targetPollutant: "Outdoor Smog",
      indoorReductionPercent: 20,
      impactExplanation: "Stops street smoke leaking under doors.",
      environmentalBenefit: "Saves indoor heating energy.",
    },
    {
      id: "hack-box-filter",
      room: "Bedroom",
      title: "Build a Box-Fan MERV-13 Air Cleaner",
      difficulty: "Low-Cost DIY",
      estimatedCost: "Under ₹1,500",
      stepByStep: [
        "Tape MERV-13 filters to a box fan.",
        "Run on medium speed in bedroom.",
      ],
      targetPollutant: "Fine Smoke (PM2.5)",
      indoorReductionPercent: 50,
      impactExplanation: "Captures half of remaining fine smoke particles.",
      environmentalBenefit: "Uses low-wattage existing box fan.",
    },
  ],
};

describe("IndoorAirLabView simulator interactions", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("decreases estimated Indoor AQI and updates aria-live status when multiple hacks are toggled", async () => {
    const user = userEvent.setup();

    globalThis.fetch = vi.fn(async () =>
      Response.json(mockHacksPayload)
    ) as typeof fetch;

    const scenario = makeTestScenario(200);
    const baselineAqi = calculateAqiFromPm25(130);
    const afterOneHackAqi = calculateAqiFromPm25(104);
    const afterTwoHacksAqi = calculateAqiFromPm25(52);
    expect(afterOneHackAqi).toBeLessThan(baselineAqi);
    expect(afterTwoHacksAqi).toBeLessThan(afterOneHackAqi);

    render(
      <VayuGuardDataProvider>
        <IndoorAirLabView
          scenario={scenario}
          familyProfile={DEFAULT_FAMILY_PROFILE}
          onOpenProfileModal={vi.fn()}
        />
      </VayuGuardDataProvider>
    );

    const tryButtons = await screen.findAllByRole("switch", {
      name: /try this/i,
    });
    expect(tryButtons).toHaveLength(2);

    const progressbar = screen.getByRole("progressbar", {
      name: /simulated indoor air aqi level/i,
    });
    expect(progressbar).toHaveAttribute("aria-valuenow", String(baselineAqi));

    // Toggle first hack (-20%): 130 * 0.8 = 104 µg/m³
    await user.click(tryButtons[0]!);
    await waitFor(() => {
      expect(progressbar).toHaveAttribute(
        "aria-valuenow",
        String(afterOneHackAqi)
      );
    });

    // Toggle second hack (-50%): 130 * 0.8 * 0.5 = 52 µg/m³
    await user.click(tryButtons[1]!);
    await waitFor(() => {
      expect(progressbar).toHaveAttribute(
        "aria-valuenow",
        String(afterTwoHacksAqi)
      );
    });

    const liveStatus = screen.getByRole("status");
    expect(liveStatus).toHaveTextContent(
      new RegExp(
        `${afterTwoHacksAqi} US AQI, 52 micrograms per cubic meter.*60 percent cleaner with 2 steps enabled`,
        "i"
      )
    );
    expect(
      screen.getByText(/−60% cleaner air \(2 steps on\)/i)
    ).toBeInTheDocument();
  });
});
