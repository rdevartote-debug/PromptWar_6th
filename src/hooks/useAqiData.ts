"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LIVE_FALLBACK_SCENARIO, SCENARIO_PRESETS } from "@/lib/presets";
import type { AirQualityScenario, ScenarioId } from "@/lib/types";

const GEOLOCATION_TIMEOUT_MS = 3_000;
const GEOLOCATION_MAX_AGE_MS = 300_000;

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

function getBrowserCoordinates(): Promise<{ lat: number; lon: number } | null> {
  if (typeof window === "undefined" || !("geolocation" in navigator)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        }),
      () => resolve(null),
      { timeout: GEOLOCATION_TIMEOUT_MS, maximumAge: GEOLOCATION_MAX_AGE_MS }
    );
  });
}

/**
 * Manages the active AirQualityScenario (demo preset or live Open-Meteo feed),
 * including client-side city caching, browser geolocation fallback, and
 * AbortController cancellation on rapid switches or unmount.
 */
export function useAqiData(
  initialScenarioId: ScenarioId = "delhi-winter-peak"
): {
  selectedScenarioId: ScenarioId;
  scenario: AirQualityScenario;
  isLoadingLive: boolean;
  fetchLiveScenario: (
    cityOverride?: string | null,
    forceRefresh?: boolean
  ) => Promise<void>;
  selectScenario: (id: ScenarioId, profileCity: string | null) => void;
  setSelectedScenarioId: (id: ScenarioId) => void;
} {
  const [selectedScenarioId, setSelectedScenarioId] =
    useState<ScenarioId>(initialScenarioId);
  const [scenario, setScenario] = useState<AirQualityScenario>(
    initialScenarioId === "live"
      ? LIVE_FALLBACK_SCENARIO
      : SCENARIO_PRESETS[initialScenarioId]
  );
  const [isLoadingLive, setIsLoadingLive] = useState(false);

  const liveCacheRef = useRef<Map<string, AirQualityScenario>>(new Map());
  const liveAbortRef = useRef<AbortController | null>(null);

  const fetchLiveScenario = useCallback(
    async (cityOverride?: string | null, forceRefresh = false) => {
      const normalizedKey = cityOverride?.trim()
        ? `city:${cityOverride.trim().toLowerCase()}`
        : "gps";

      if (!forceRefresh) {
        const cached = liveCacheRef.current.get(normalizedKey);
        if (cached) {
          setScenario(cached);
          return;
        }
      }

      liveAbortRef.current?.abort();
      const controller = new AbortController();
      liveAbortRef.current = controller;

      setIsLoadingLive(true);
      try {
        let query = "/api/aqi?scenario=live";
        if (cityOverride?.trim()) {
          query = `/api/aqi?scenario=live&city=${encodeURIComponent(cityOverride.trim())}`;
        } else {
          const coords = await getBrowserCoordinates();
          if (controller.signal.aborted) return;
          if (coords) {
            query = `/api/aqi?scenario=live&lat=${coords.lat}&lon=${coords.lon}`;
          }
        }

        const res = await fetch(query, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Failed to load live AQI");
        const data: AirQualityScenario = await res.json();
        if (controller.signal.aborted) return;

        liveCacheRef.current.set(normalizedKey, data);
        setScenario(data);
      } catch (err) {
        if (isAbortError(err)) return;
        setScenario(LIVE_FALLBACK_SCENARIO);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingLive(false);
        }
      }
    },
    []
  );

  const selectScenario = useCallback(
    (id: ScenarioId, profileCity: string | null) => {
      setSelectedScenarioId(id);
      if (id === "live") {
        void fetchLiveScenario(profileCity, false);
      } else {
        liveAbortRef.current?.abort();
        setIsLoadingLive(false);
        setScenario(SCENARIO_PRESETS[id]);
      }
    },
    [fetchLiveScenario]
  );

  useEffect(() => {
    const abortRef = liveAbortRef;
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  return {
    selectedScenarioId,
    scenario,
    isLoadingLive,
    fetchLiveScenario,
    selectScenario,
    setSelectedScenarioId,
  };
}
