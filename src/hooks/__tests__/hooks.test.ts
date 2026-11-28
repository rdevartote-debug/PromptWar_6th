import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAiSection } from "@/hooks/useAiSection";
import { useAqiData } from "@/hooks/useAqiData";
import { useCopilotChat } from "@/hooks/useCopilotChat";
import { useFamilyProfile } from "@/hooks/useFamilyProfile";
import { useTablistKeyboard } from "@/hooks/useTablistKeyboard";
import { VayuGuardProvider, useVayuGuard } from "@/context/vayu-context";
import { FAMILY_PROFILE_STORAGE_KEY } from "@/lib/constants";
import { SCENARIO_PRESETS } from "@/lib/presets";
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
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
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

describe("useTablistKeyboard & VayuGuardProvider", () => {
  it("handles ArrowLeft, ArrowRight, Home, and End keys on tablists", () => {
    const onSelect = vi.fn();
    const items = [{ id: "a" as const }, { id: "b" as const }, { id: "c" as const }];
    const { result } = renderHook(() => useTablistKeyboard(items, onSelect));

    const makeEvent = (key: string) => ({
      key,
      preventDefault: vi.fn(),
    });

    act(() => result.current.handleKeyDown(makeEvent("ArrowRight"), 0));
    expect(onSelect).toHaveBeenCalledWith("b");

    act(() => result.current.handleKeyDown(makeEvent("ArrowLeft"), 0));
    expect(onSelect).toHaveBeenCalledWith("c");

    act(() => result.current.handleKeyDown(makeEvent("End"), 0));
    expect(onSelect).toHaveBeenCalledWith("c");

    act(() => result.current.handleKeyDown(makeEvent("Home"), 2));
    expect(onSelect).toHaveBeenCalledWith("a");

    act(() => result.current.handleKeyDown(makeEvent("Enter"), 0));
    expect(onSelect).toHaveBeenCalledTimes(4);
  });

  it("provides shared AQI, tab, and profile state via VayuGuardProvider", () => {
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(VayuGuardProvider, null, children);
    const { result } = renderHook(() => useVayuGuard(), { wrapper });
    expect(result.current.activeTab).toBe("dashboard");

    act(() => {
      result.current.selectTab("routine");
    });
    expect(result.current.activeTab).toBe("routine");
    expect(result.current.statusAnnouncement).toContain("Daily Routine");
  });
});

describe("useCopilotChat", () => {
  it("streams assistant response chunks and handles fetch errors gracefully", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode("Stay indoors "));
        controller.enqueue(encoder.encode("until 13:00."));
        controller.close();
      },
    });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(stream, {
        status: 200,
        headers: { "X-Vayuguard-Mode": "gemini", "X-Vayuguard-Model": "flash" },
      })
    );

    const { result } = renderHook(() =>
      useCopilotChat(SCENARIO_PRESETS["delhi-winter-peak"], DEFAULT_FAMILY_PROFILE)
    );

    await act(async () => {
      await result.current.sendQuestion("Should kids go out?");
    });

    expect(result.current.messages).toHaveLength(3);
    expect(result.current.messages[2]?.content).toContain("Stay indoors until 13:00.");
    expect(result.current.messages[2]?.mode).toBe("gemini");

    fetchSpy.mockRejectedValueOnce(new Error("Offline"));
    await act(async () => {
      await result.current.sendQuestion("What about masks?");
    });
    expect(result.current.messages[4]?.content).toContain("couldn't connect");

    await act(async () => {
      await result.current.sendQuestion("   ");
    });
    expect(result.current.messages).toHaveLength(5);

    fetchSpy.mockResolvedValueOnce(new Response("err", { status: 500 }));
    await act(async () => {
      await result.current.sendQuestion("Retry?");
    });
    expect(result.current.messages[6]?.content).toContain("couldn't connect");

    const moderateHook = renderHook(() =>
      useCopilotChat(SCENARIO_PRESETS["bengaluru-moderate"], {
        ...DEFAULT_FAMILY_PROFILE,
        ownsAirPurifier: true,
      })
    );
    expect(moderateHook.result.current.starterPrompts[1]).toContain("purifier");

    fetchSpy.mockRestore();
  });
});
