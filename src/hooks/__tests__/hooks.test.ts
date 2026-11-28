import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAiSection } from "@/hooks/useAiSection";
import { useAqiData } from "@/hooks/useAqiData";
import { useFamilyProfile } from "@/hooks/useFamilyProfile";
import { FAMILY_PROFILE_STORAGE_KEY } from "@/lib/constants";
import { DEFAULT_FAMILY_PROFILE } from "@/lib/profile";

describe("useFamilyProfile", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns default profile when localStorage is empty or corrupted and persists updates", () => {
    window.localStorage.setItem(FAMILY_PROFILE_STORAGE_KEY, "{bad-json");

    const { result } = renderHook(() => useFamilyProfile());
    expect(result.current.familyProfile.locationPreset).toBe(
      DEFAULT_FAMILY_PROFILE.locationPreset
    );

    act(() => {
      result.current.updateFamilyProfile({
        ...DEFAULT_FAMILY_PROFILE,
        isConfigured: true,
        locationPreset: "Mumbai",
        totalMembers: 5,
      });
    });

    expect(result.current.familyProfile.locationPreset).toBe("Mumbai");
    expect(result.current.familyProfile.totalMembers).toBe(5);
  });
});

describe("useAiSection", () => {
  it("fetches data when uncached, handles errors, and aborts in-flight requests on unmount", async () => {
    let capturedSignal: AbortSignal | undefined;
    const onSuccess = vi.fn();

    const { unmount } = renderHook(() =>
      useAiSection<string>({
        cachedData: null,
        cacheKey: "key-1",
        fetcher: (signal) => {
          capturedSignal = signal;
          return new Promise<string>(() => {});
        },
        onSuccess,
        errorFallbackMessage: "Failed to load",
      })
    );

    await waitFor(() => {
      expect(capturedSignal).toBeDefined();
    });

    unmount();
    expect(capturedSignal?.aborted).toBe(true);
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("sets errorMessage when fetcher rejects with a non-abort error and supports handleRegenerate", async () => {
    const onSuccess = vi.fn();

    const { result } = renderHook(() =>
      useAiSection<string>({
        cachedData: null,
        cacheKey: "key-err",
        fetcher: () => Promise.reject(new Error("Network error")),
        onSuccess,
        errorFallbackMessage: "Could not load section.",
      })
    );

    await waitFor(() => {
      expect(result.current.errorMessage).toBe("Could not load section.");
    });
    expect(result.current.isLoading).toBe(false);

    const okFetcher = vi.fn().mockResolvedValue("fresh-data");
    const { result: okResult } = renderHook(() =>
      useAiSection<string>({
        cachedData: "cached",
        cacheKey: "key-ok",
        fetcher: okFetcher,
        onSuccess,
        errorFallbackMessage: "Err",
      })
    );
    await act(async () => {
      await okResult.current.handleRegenerate();
    });
    expect(onSuccess).toHaveBeenCalledWith("key-ok", "fresh-data");
  });
});

describe("useAqiData", () => {
  it("switches calibrated preset scenarios and fetches live city AQI with caching", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        Response.json({
          id: "live",
          shortLabel: "Jaipur",
          dropdownLabel: "Live Location",
          locationName: "Jaipur, India",
          regionLabel: "Open-Meteo",
          coordinates: { lat: 26.9, lon: 75.8 },
          aqi: 140,
          dominantPollutant: "PM2.5",
          pollutants: { pm25: 55, pm10: 90, no2: 20, o3: 30, co: 0.6, so2: 8 },
          weather: {
            tempC: 18,
            humidityPct: 50,
            windKmh: 10,
            inversionRisk: "Moderate",
            visibilityKm: 5,
          },
          hourlyTrend: [],
          ventilationAnalysis: {
            bestWindow: { startHour: "13:00", endHour: "16:00", avgPm25: 40 },
            lockdownZones: [],
          },
          civicAlert: "Moderate",
          schoolAdvisory: "Normal",
          updatedAtLabel: "Live",
          source: "live-sensor",
        })
      );

    const { result } = renderHook(() => useAqiData("delhi-winter-peak"));
    expect(result.current.scenario.id).toBe("delhi-winter-peak");

    act(() => {
      result.current.selectScenario("bengaluru-moderate", null);
    });
    expect(result.current.selectedScenarioId).toBe("bengaluru-moderate");
    expect(result.current.scenario.id).toBe("bengaluru-moderate");

    await act(async () => {
      await result.current.fetchLiveScenario("Jaipur", false);
    });
    expect(result.current.scenario.locationName).toBe("Jaipur, India");

    await act(async () => {
      await result.current.fetchLiveScenario("Jaipur", false);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fetchSpy.mockRejectedValueOnce(new Error("Network down"));
    await act(async () => {
      await result.current.fetchLiveScenario(null, true);
    });
    expect(result.current.scenario.source).toBe("live-fallback");

    fetchSpy.mockRestore();
  });
});
