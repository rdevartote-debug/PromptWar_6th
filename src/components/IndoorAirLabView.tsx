"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildClientAiCacheKey,
  useVayuGuardData,
} from "@/components/VayuGuardDataContext";
import { IaqFilterBar } from "@/components/indoor/IaqFilterBar";
import { IaqHackCard } from "@/components/indoor/IaqHackCard";
import { IndoorSimulatorWidget } from "@/components/indoor/IndoorSimulatorWidget";
import { MythVsFactCard } from "@/components/indoor/MythVsFactCard";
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

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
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
  const data = cachedEntry?.data ?? null;
  const appliedHackIds = useMemo(
    () => cachedEntry?.appliedHackIds ?? [],
    [cachedEntry?.appliedHackIds]
  );

  const [isLoading, setIsLoading] = useState<boolean>(() => !cachedEntry);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<"All" | IaqRoom>("All");
  const [selectedDifficulty, setSelectedDifficulty] = useState<
    "All Levels" | IaqDifficulty
  >("All Levels");
  const activeAbortRef = useRef<AbortController | null>(null);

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

  const handleRegenerate = useCallback(async () => {
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const payload = await fetchIaqHacks(controller.signal);
      if (controller.signal.aborted) return;
      setIaqData(cacheKey, payload);
    } catch (err) {
      if (isAbortError(err)) return;
      setErrorMessage("Could not load indoor air hacks. Please retry.");
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [cacheKey, fetchIaqHacks, setIaqData]);

  useEffect(() => {
    if (cachedEntry) {
      return;
    }

    const controller = new AbortController();
    activeAbortRef.current = controller;

    const timer = window.setTimeout(() => {
      if (controller.signal.aborted) return;
      setIsLoading(true);
      setErrorMessage(null);
      fetchIaqHacks(controller.signal)
        .then((payload) => {
          if (controller.signal.aborted) return;
          setIaqData(cacheKey, payload);
        })
        .catch((err) => {
          if (isAbortError(err)) return;
          setErrorMessage("Could not load indoor air hacks. Please retry.");
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        });
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cachedEntry, cacheKey, fetchIaqHacks, setIaqData]);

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

      {showLoading && (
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
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs text-rose-900">
          {errorMessage}
        </div>
      )}

      {!showLoading && data && (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredHacks.map((hack) => (
            <IaqHackCard
              key={hack.id}
              hack={hack}
              isApplied={appliedHackIds.includes(hack.id)}
              onToggle={handleToggleHack}
            />
          ))}
        </div>
      )}

      {!showLoading && data && filteredHacks.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          No hacks match the selected room and difficulty filters. Try selecting{" "}
          <button
            type="button"
            onClick={() => {
              setSelectedRoom("All");
              setSelectedDifficulty("All Levels");
            }}
            className="font-semibold text-slate-900 underline cursor-pointer"
          >
            All Rooms &amp; All Levels
          </button>
          .
        </div>
      )}

      <MythVsFactCard />
    </section>
  );
}
