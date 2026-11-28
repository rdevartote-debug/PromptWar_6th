"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getAqiTierTheme } from "@/lib/calculations";
import type {
  AirQualityScenario,
  DailyRoutinePlan,
  FamilyProfile,
  IaqHacksResponse,
} from "@/lib/types";

export interface CachedRoutineEntry {
  plan: DailyRoutinePlan;
  checkedSwapIds: string[];
}

export interface CachedIaqEntry {
  data: IaqHacksResponse;
  appliedHackIds: string[];
}

interface VayuGuardDataContextValue {
  routineCache: Record<string, CachedRoutineEntry>;
  iaqCache: Record<string, CachedIaqEntry>;
  setRoutinePlan: (cacheKey: string, plan: DailyRoutinePlan) => void;
  toggleRoutineSwap: (cacheKey: string, swapId: string) => void;
  setIaqData: (cacheKey: string, data: IaqHacksResponse) => void;
  toggleIaqHack: (cacheKey: string, hackId: string) => void;
  resetIaqHacks: (cacheKey: string) => void;
}

const VayuGuardDataContext = createContext<VayuGuardDataContextValue | null>(
  null
);

/**
 * Builds a stable client-side cache key matching server routine/IAQ cache boundaries
 * (`{ city, aqiTier, familyProfile }`).
 */
export function buildClientAiCacheKey(
  scenario: AirQualityScenario,
  profile: FamilyProfile
): string {
  const tier = getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25).severity;
  const sortedSensitive = [...profile.sensitiveGroups].sort().join(",");
  return [
    scenario.locationName.trim().toLowerCase(),
    tier,
    profile.totalMembers,
    sortedSensitive,
    profile.commuteMode,
    profile.dwellingType,
    profile.cookingFuel,
    profile.ownsAirPurifier ? "1" : "0",
    profile.hasCrossVentilation ? "1" : "0",
    profile.budgetPreference,
  ].join("|");
}

/**
 * Shared client cache provider preserving generated routines, IAQ hacks,
 * and user swap/hack toggles across tab navigation.
 */
export function VayuGuardDataProvider({ children }: { children: ReactNode }) {
  const [routineCache, setRoutineCache] = useState<
    Record<string, CachedRoutineEntry>
  >({});
  const [iaqCache, setIaqCache] = useState<Record<string, CachedIaqEntry>>({});

  const setRoutinePlan = useCallback(
    (cacheKey: string, plan: DailyRoutinePlan) => {
      setRoutineCache((prev) => ({
        ...prev,
        [cacheKey]: { plan, checkedSwapIds: [] },
      }));
    },
    []
  );

  const toggleRoutineSwap = useCallback((cacheKey: string, swapId: string) => {
    setRoutineCache((prev) => {
      const current = prev[cacheKey];
      if (!current) return prev;
      const exists = current.checkedSwapIds.includes(swapId);
      const checkedSwapIds = exists
        ? current.checkedSwapIds.filter((item) => item !== swapId)
        : [...current.checkedSwapIds, swapId];
      return {
        ...prev,
        [cacheKey]: { ...current, checkedSwapIds },
      };
    });
  }, []);

  const setIaqData = useCallback((cacheKey: string, data: IaqHacksResponse) => {
    setIaqCache((prev) => ({
      ...prev,
      [cacheKey]: { data, appliedHackIds: [] },
    }));
  }, []);

  const toggleIaqHack = useCallback((cacheKey: string, hackId: string) => {
    setIaqCache((prev) => {
      const current = prev[cacheKey];
      if (!current) return prev;
      const exists = current.appliedHackIds.includes(hackId);
      const appliedHackIds = exists
        ? current.appliedHackIds.filter((item) => item !== hackId)
        : [...current.appliedHackIds, hackId];
      return {
        ...prev,
        [cacheKey]: { ...current, appliedHackIds },
      };
    });
  }, []);

  const resetIaqHacks = useCallback((cacheKey: string) => {
    setIaqCache((prev) => {
      const current = prev[cacheKey];
      if (!current) return prev;
      return {
        ...prev,
        [cacheKey]: { ...current, appliedHackIds: [] },
      };
    });
  }, []);

  const value = useMemo<VayuGuardDataContextValue>(
    () => ({
      routineCache,
      iaqCache,
      setRoutinePlan,
      toggleRoutineSwap,
      setIaqData,
      toggleIaqHack,
      resetIaqHacks,
    }),
    [
      routineCache,
      iaqCache,
      setRoutinePlan,
      toggleRoutineSwap,
      setIaqData,
      toggleIaqHack,
      resetIaqHacks,
    ]
  );

  return (
    <VayuGuardDataContext.Provider value={value}>
      {children}
    </VayuGuardDataContext.Provider>
  );
}

/**
 * Reads the VayuGuard client response cache context.
 */
export function useVayuGuardData(): VayuGuardDataContextValue {
  const ctx = useContext(VayuGuardDataContext);
  if (!ctx) {
    throw new Error(
      "useVayuGuardData must be used inside a VayuGuardDataProvider."
    );
  }
  return ctx;
}
