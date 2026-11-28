"use client";

import { useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { MotionConfig } from "framer-motion";
import { BookOpen } from "lucide-react";
import { FamilyProfileModal } from "@/components/FamilyProfileModal";
import { MethodologyModal } from "@/components/MethodologyModal";
import { TopNav } from "@/components/TopNav";
import { VayuGuardDataProvider } from "@/components/VayuGuardDataContext";
import { ViewsOverview } from "@/components/ViewsOverview";
import { useAqiData } from "@/hooks/useAqiData";
import { useFamilyProfile } from "@/hooks/useFamilyProfile";
import { getAqiTierTheme } from "@/lib/calculations";
import { getEffectiveCityFromProfile } from "@/lib/profile";
import type { FamilyProfile, NavTabId, ScenarioId } from "@/lib/types";

const LazyCopilotDrawer = dynamic(
  () =>
    import("@/components/CopilotDrawer").then((mod) => mod.CopilotDrawer),
  { ssr: false }
);

/**
 * Root client shell orchestrating active AQI scenario, family profile,
 * navigation tabs, and modal/drawer state.
 */
export function VayuGuardShell() {
  const [activeTab, setActiveTab] = useState<NavTabId>("dashboard");
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isMethodologyOpen, setIsMethodologyOpen] = useState(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [hasOpenedCopilot, setHasOpenedCopilot] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");

  const { familyProfile, updateFamilyProfile } = useFamilyProfile();
  const {
    selectedScenarioId,
    scenario,
    isLoadingLive,
    fetchLiveScenario,
    selectScenario,
    setSelectedScenarioId,
  } = useAqiData("delhi-winter-peak");

  const handleSelectScenario = useCallback(
    (id: ScenarioId) => {
      selectScenario(id, getEffectiveCityFromProfile(familyProfile));
    },
    [familyProfile, selectScenario]
  );

  const handleSelectTab = useCallback((tab: NavTabId) => {
    setActiveTab(tab);
    const labelMap: Record<NavTabId, string> = {
      dashboard: "Dashboard",
      routine: "Daily Routine",
      "indoor-lab": "Indoor Air Lab",
      "community-shield": "Community Shield",
    };
    setStatusAnnouncement(`Switched to ${labelMap[tab]} view.`);
  }, []);

  const handleSaveProfile = useCallback(
    (updated: FamilyProfile, applyLocationLive: boolean) => {
      updateFamilyProfile(updated);
      setIsProfileModalOpen(false);
      setStatusAnnouncement("Family profile saved.");
      if (applyLocationLive) {
        setSelectedScenarioId("live");
        void fetchLiveScenario(getEffectiveCityFromProfile(updated), true);
      }
    },
    [fetchLiveScenario, setSelectedScenarioId, updateFamilyProfile]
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
              : statusAnnouncement ||
                `Active air quality scenario: ${scenario.locationName}, US AQI ${scenario.aqi}, ${activeTheme.label}.`}
          </div>

          <TopNav
            scenario={scenario}
            selectedScenarioId={selectedScenarioId}
            activeTab={activeTab}
            familyProfile={familyProfile}
            isCopilotOpen={isCopilotOpen}
            isLoadingLive={isLoadingLive}
            onSelectScenario={handleSelectScenario}
            onSelectTab={handleSelectTab}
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
