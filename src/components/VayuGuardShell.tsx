"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { BookOpen } from "lucide-react";
import { CopilotDrawer } from "@/components/CopilotDrawer";
import { FamilyProfileModal } from "@/components/FamilyProfileModal";
import { MethodologyModal } from "@/components/MethodologyModal";
import { TopNav } from "@/components/TopNav";
import { ViewsOverview } from "@/components/ViewsOverview";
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
  const [isLoadingLive, setIsLoadingLive] = useState(false);

  const fetchLiveScenario = useCallback(async (cityOverride?: string | null) => {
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

        if (coords) {
          query = `/api/aqi?scenario=live&lat=${coords.lat}&lon=${coords.lon}`;
        }
      }

      const res = await fetch(query, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load live AQI");
      const data = (await res.json()) as AirQualityScenario;
      setScenario(data);
    } catch {
      setScenario(LIVE_FALLBACK_SCENARIO);
    } finally {
      setIsLoadingLive(false);
    }
  }, []);

  const handleSelectScenario = useCallback(
    (id: ScenarioId) => {
      setSelectedScenarioId(id);
      if (id === "live") {
        const profileCity = getEffectiveCityFromProfile(familyProfile);
        void fetchLiveScenario(profileCity);
      } else {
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
        void fetchLiveScenario(city);
      }
    },
    [fetchLiveScenario]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsCopilotOpen(false);
        setIsProfileModalOpen(false);
        setIsMethodologyOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopNav
        scenario={scenario}
        selectedScenarioId={selectedScenarioId}
        activeTab={activeTab}
        familyProfile={familyProfile}
        isCopilotOpen={isCopilotOpen}
        isLoadingLive={isLoadingLive}
        onSelectScenario={handleSelectScenario}
        onSelectTab={setActiveTab}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
        onToggleCopilot={() => setIsCopilotOpen((prev) => !prev)}
        onRefreshLive={() =>
          void fetchLiveScenario(getEffectiveCityFromProfile(familyProfile))
        }
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <ViewsOverview
          scenario={scenario}
          activeTab={activeTab}
          familyProfile={familyProfile}
          onOpenCopilot={() => setIsCopilotOpen(true)}
          onOpenProfileModal={() => setIsProfileModalOpen(true)}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white pt-4 pb-20 md:pb-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <span>
              VayuGuard AI · Atmospheric Civic Tech
            </span>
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
        onClose={() => setIsProfileModalOpen(false)}
        onSave={handleSaveProfile}
      />

      <MethodologyModal
        isOpen={isMethodologyOpen}
        onClose={() => setIsMethodologyOpen(false)}
      />

      <CopilotDrawer
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        scenario={scenario}
        familyProfile={familyProfile}
      />
    </div>
  );
}
