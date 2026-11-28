"use client";

import { useCallback, useMemo, useState } from "react";
import {
  buildClientAiCacheKey,
  useVayuGuardData,
} from "@/components/VayuGuardDataContext";
import { IaqFilterBar } from "@/components/indoor/IaqFilterBar";
import { IaqFilteredGrid } from "@/components/indoor/IaqFilteredGrid";
import { IndoorSimulatorWidget } from "@/components/indoor/IndoorSimulatorWidget";
import { MythVsFactCard } from "@/components/indoor/MythVsFactCard";
import { useAiSection } from "@/hooks/useAiSection";
import { simulateIndoorAirQuality } from "@/lib/calculations";
import { DEFAULT_INDOOR_INFILTRATION_PERCENT } from "@/lib/constants";
import type {
  AirQualityScenario,
  FamilyProfile,
  IaqDifficulty,
  IaqHacksResponse,
  IaqRoom,
} from "@/lib/types";

interface IndoorAirLabViewProps {
  scenario: AirQualityScenario;
  familyProfile: FamilyProfile;
  onOpenProfileModal: () => void;
}

function IaqSkeletonGrid() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading indoor air hacks"
      className="grid gap-4 md:grid-cols-2 animate-pulse"
    >
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={`skel-iaq-${idx}`}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              <div className="h-5 w-20 rounded bg-slate-200" />
              <div className="h-5 w-20 rounded-full bg-slate-200" />
            </div>
            <div className="h-5 w-16 rounded bg-slate-200" />
          </div>
          <div className="h-4 w-3/4 rounded bg-slate-200" />
          <div className="space-y-2">
            <div className="h-3 w-full rounded bg-slate-100" />
            <div className="h-3 w-5/6 rounded bg-slate-100" />
          </div>
          <div className="h-10 w-full rounded-lg bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function IndoorAirLabView({
  scenario,
  familyProfile,
  onOpenProfileModal,
}: IndoorAirLabViewProps) {
  const { iaqCache, setIaqData, toggleIaqHack, resetIaqHacks } =
    useVayuGuardData();

  const cacheKey = useMemo(
    () => buildClientAiCacheKey(scenario, familyProfile),
    [scenario, familyProfile]
  );

  const cachedEntry = iaqCache[cacheKey];
  const appliedHackIds = useMemo(
    () => cachedEntry?.appliedHackIds ?? [],
    [cachedEntry?.appliedHackIds]
  );

  const [selectedRoom, setSelectedRoom] = useState<"All" | IaqRoom>("All");
  const [selectedDifficulty, setSelectedDifficulty] = useState<
    "All Levels" | IaqDifficulty
  >("All Levels");

  const fetchIaqHacks = useCallback(
    async (signal: AbortSignal): Promise<IaqHacksResponse> => {
      const res = await fetch("/api/ai/iaq-hacks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          profile: {
            ownsAirPurifier: familyProfile.ownsAirPurifier,
            cookingFuel: familyProfile.cookingFuel,
            dwellingType: familyProfile.dwellingType,
            hasCrossVentilation: familyProfile.hasCrossVentilation,
            budgetPreference: familyProfile.budgetPreference,
            commuteMode: familyProfile.commuteMode,
            totalMembers: familyProfile.totalMembers,
            sensitiveGroups: familyProfile.sensitiveGroups,
          },
          airQuality: {
            locationName: scenario.locationName,
            aqi: scenario.aqi,
            pm25: scenario.pollutants.pm25,
            pm10: scenario.pollutants.pm10,
            windKmh: scenario.weather.windKmh,
            inversionRisk: scenario.weather.inversionRisk,
          },
        }),
      });

      if (!res.ok) {
        throw new Error(`IAQ Hacks API returned ${res.status}`);
      }

      const json: IaqHacksResponse = await res.json();
      return json;
    },
    [familyProfile, scenario]
  );

  const { data, isLoading, errorMessage, handleRegenerate } =
    useAiSection<IaqHacksResponse>({
      cachedData: cachedEntry?.data ?? null,
      cacheKey,
      fetcher: fetchIaqHacks,
      onSuccess: setIaqData,
      errorFallbackMessage: "Could not load indoor air hacks. Please retry.",
    });

  const handleToggleHack = useCallback(
    (id: string) => {
      toggleIaqHack(cacheKey, id);
    },
    [cacheKey, toggleIaqHack]
  );

  const handleResetHacks = useCallback(() => {
    resetIaqHacks(cacheKey);
  }, [cacheKey, resetIaqHacks]);

  const handleRefresh = useCallback(() => {
    void handleRegenerate();
  }, [handleRegenerate]);

  const handleResetFilters = useCallback(() => {
    setSelectedRoom("All");
    setSelectedDifficulty("All Levels");
  }, []);

  const hacks = useMemo(() => data?.hacks ?? [], [data]);
  const appliedHacks = useMemo(
    () => hacks.filter((h) => appliedHackIds.includes(h.id)),
    [hacks, appliedHackIds]
  );
  const simulation = useMemo(
    () =>
      simulateIndoorAirQuality(
        scenario.pollutants.pm25,
        appliedHacks,
        data?.infiltrationBaselinePercent ?? DEFAULT_INDOOR_INFILTRATION_PERCENT
      ),
    [scenario.pollutants.pm25, appliedHacks, data?.infiltrationBaselinePercent]
  );

  const filteredHacks = useMemo(
    () =>
      hacks.filter((hack) => {
        const roomMatch = selectedRoom === "All" || hack.room === selectedRoom;
        const diffMatch =
          selectedDifficulty === "All Levels" ||
          hack.difficulty === selectedDifficulty;
        return roomMatch && diffMatch;
      }),
    [hacks, selectedRoom, selectedDifficulty]
  );

  const showLoading = isLoading && !data;

  return (
    <section className="space-y-6">
      <IndoorSimulatorWidget
        scenario={scenario}
        familyProfile={familyProfile}
        data={data}
        hacks={hacks}
        appliedHacks={appliedHacks}
        appliedHackIds={appliedHackIds}
        simulation={simulation}
        isLoading={showLoading}
        onToggleHack={handleToggleHack}
        onResetHacks={handleResetHacks}
        onOpenProfileModal={onOpenProfileModal}
        onRefresh={handleRefresh}
      />

      <IaqFilterBar
        hacks={hacks}
        selectedRoom={selectedRoom}
        selectedDifficulty={selectedDifficulty}
        onSelectRoom={setSelectedRoom}
        onSelectDifficulty={setSelectedDifficulty}
      />

      <div
        id="iaq-hacks-tabpanel"
        role="tabpanel"
        aria-labelledby={`iaq-room-tab-${selectedRoom.toLowerCase().replace(/\s+/g, "-")}`}
      >
        {showLoading && <IaqSkeletonGrid />}

        {errorMessage && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs text-rose-900">
            {errorMessage}
          </div>
        )}

        {!showLoading && data && (
          <IaqFilteredGrid
            hacks={filteredHacks}
            appliedHackIds={appliedHackIds}
            onToggleHack={handleToggleHack}
            onResetFilters={handleResetFilters}
          />
        )}
      </div>

      <MythVsFactCard />
    </section>
  );
}
