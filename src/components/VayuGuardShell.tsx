"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import dynamic from "next/dynamic";
import { MotionConfig } from "framer-motion";
import { BookOpen } from "lucide-react";
import { FamilyProfileModal } from "@/components/FamilyProfileModal";
import { MethodologyModal } from "@/components/MethodologyModal";
import { TopNav } from "@/components/TopNav";
import { VayuGuardDataProvider } from "@/components/VayuGuardDataContext";
import { ViewsOverview } from "@/components/ViewsOverview";
import { getAqiTierTheme } from "@/lib/calculations";
import { LIVE_FALLBACK_SCENARIO, SCENARIO_PRESETS } from "@/lib/presets";
import {
  getEffectiveCityFromProfile,
  getFamilyProfileServerSnapshot,
  loadFamilyProfile,
  saveFamilyProfile,
  subscribeToFamilyProfile,
} from "@/lib/profile";
import type {
  AirQualityScenario,
  FamilyProfile,
  NavTabId,
  ScenarioId,
} from "@/lib/types";

const LazyCopilotDrawer = dynamic(
  () =>
    import("@/components/CopilotDrawer").then((mod) => mod.CopilotDrawer),
  { ssr: false }
);

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

export function VayuGuardShell() {
  const [selectedScenarioId, setSelectedScenarioId] =
    useState<ScenarioId>("delhi-winter-peak");
  const [scenario, setScenario] = useState<AirQualityScenario>(
    SCENARIO_PRESETS["delhi-winter-peak"]
  );
  const [activeTab, setActiveTab] = useState<NavTabId>("dashboard");
  const familyProfile = useSyncExternalStore(
    subscribeToFamilyProfile,
    loadFamilyProfile,
    getFamilyProfileServerSnapshot
  );
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isMethodologyOpen, setIsMethodologyOpen] = useState(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [hasOpenedCopilot, setHasOpenedCopilot] = useState(false);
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

        if (cityOverride && cityOverride.trim()) {
          query = `/api/aqi?scenario=live&city=${encodeURIComponent(
            cityOverride.trim()
          )}`;
        } else if (typeof window !== "undefined" && "geolocation" in navigator) {
          const coords = await new Promise<{ lat: number; lon: number } | null>(
            (resolve) => {
              navigator.geolocation.getCurrentPosition(
                (pos) =>
                  resolve({
                    lat: pos.coords.latitude,
                    lon: pos.coords.longitude,
                  }),
                () => resolve(null),
                { timeout: 3000, maximumAge: 300000 }
              );
            }
          );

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

  const handleSelectScenario = useCallback(
    (id: ScenarioId) => {
      setSelectedScenarioId(id);
      if (id === "live") {
        const profileCity = getEffectiveCityFromProfile(familyProfile);
        void fetchLiveScenario(profileCity, false);
      } else {
        liveAbortRef.current?.abort();
        setIsLoadingLive(false);
        setScenario(SCENARIO_PRESETS[id]);
      }
    },
    [familyProfile, fetchLiveScenario]
  );

  const handleSaveProfile = useCallback(
    (updated: FamilyProfile, applyLocationLive: boolean) => {
      saveFamilyProfile(updated);
      setIsProfileModalOpen(false);

      if (applyLocationLive) {
        const city = getEffectiveCityFromProfile(updated);
        setSelectedScenarioId("live");
        void fetchLiveScenario(city, true);
      }
    },
    [fetchLiveScenario]
  );

  const handleOpenProfileModal = useCallback(() => {
    setIsProfileModalOpen(true);
  }, []);

  const handleCloseProfileModal = useCallback(() => {
    setIsProfileModalOpen(false);
  }, []);

  const handleOpenCopilot = useCallback(() => {
    setHasOpenedCopilot(true);
    setIsCopilotOpen(true);
  }, []);

  const handleToggleCopilot = useCallback(() => {
    setHasOpenedCopilot(true);
    setIsCopilotOpen((prev) => !prev);
  }, []);

  const handleCloseCopilot = useCallback(() => {
    setIsCopilotOpen(false);
  }, []);

  const handleRefreshLive = useCallback(() => {
    void fetchLiveScenario(getEffectiveCityFromProfile(familyProfile), true);
  }, [familyProfile, fetchLiveScenario]);

  const activeTheme = useMemo(
    () => getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25),
    [scenario.aqi, scenario.pollutants.pm25]
  );

  useEffect(() => {
    const abortRef = liveAbortRef;
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <VayuGuardDataProvider>
        <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="sr-only"
          >
            {isLoadingLive
              ? "Loading live air quality telemetry."
              : `Active air quality scenario: ${scenario.locationName}, US AQI ${scenario.aqi}, ${activeTheme.label}.`}
          </div>

          <TopNav
            scenario={scenario}
            selectedScenarioId={selectedScenarioId}
            activeTab={activeTab}
            familyProfile={familyProfile}
            isCopilotOpen={isCopilotOpen}
            isLoadingLive={isLoadingLive}
            onSelectScenario={handleSelectScenario}
            onSelectTab={setActiveTab}
            onOpenProfileModal={handleOpenProfileModal}
            onToggleCopilot={handleToggleCopilot}
            onRefreshLive={handleRefreshLive}
          />

          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 focus:outline-none"
          >
            <ViewsOverview
              scenario={scenario}
              activeTab={activeTab}
              familyProfile={familyProfile}
              onOpenCopilot={handleOpenCopilot}
              onOpenProfileModal={handleOpenProfileModal}
            />
          </main>

        <footer className="border-t border-slate-200 bg-white pt-4 pb-20 md:pb-4">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
              <span>VayuGuard AI · Atmospheric Civic Tech</span>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => setIsMethodologyOpen(true)}
                className="inline-flex items-center gap-1.5 font-medium text-slate-800 hover:text-slate-950 underline underline-offset-2 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-slate-500" />
                <span>How Impact Is Calculated</span>
              </button>
            </div>
            <span className="text-center sm:text-right text-slate-500">
              Informational planning only — consult a doctor for acute symptoms.
            </span>
          </div>
        </footer>

        <FamilyProfileModal
          key={
            isProfileModalOpen
              ? `open-${familyProfile.updatedAt ?? "init"}`
              : "closed"
          }
          isOpen={isProfileModalOpen}
          initialProfile={familyProfile}
          onClose={handleCloseProfileModal}
          onSave={handleSaveProfile}
        />

        <MethodologyModal
          isOpen={isMethodologyOpen}
          onClose={() => setIsMethodologyOpen(false)}
        />

          {hasOpenedCopilot && (
            <LazyCopilotDrawer
              isOpen={isCopilotOpen}
              onClose={handleCloseCopilot}
              scenario={scenario}
              familyProfile={familyProfile}
            />
          )}
        </div>
      </VayuGuardDataProvider>
    </MotionConfig>
  );
}
