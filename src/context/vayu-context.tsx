"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAqiData } from "@/hooks/useAqiData";
import { useFamilyProfile } from "@/hooks/useFamilyProfile";
import { getEffectiveCityFromProfile } from "@/lib/profile";
import type {
  AirQualityScenario,
  FamilyProfile,
  NavTabId,
  ScenarioId,
} from "@/lib/types";

interface VayuGuardContextValue {
  scenario: AirQualityScenario;
  selectedScenarioId: ScenarioId;
  activeTab: NavTabId;
  familyProfile: FamilyProfile;
  isLoadingLive: boolean;
  statusAnnouncement: string;
  selectScenario: (id: ScenarioId) => void;
  selectTab: (tab: NavTabId) => void;
  saveProfile: (updated: FamilyProfile, applyLocationLive: boolean) => void;
  refreshLive: () => void;
}

const TAB_LABELS: Record<NavTabId, string> = {
  dashboard: "Dashboard",
  routine: "Daily Routine",
  "indoor-lab": "Indoor Air Lab",
  "community-shield": "Community Shield",
};

const VayuGuardContext = createContext<VayuGuardContextValue | null>(null);

/**
 * Root application context providing live AQI scenario, active navigation tab,
 * persisted family profile, and screen-reader announcements without prop drilling.
 */
export function VayuGuardProvider({ children }: { children: ReactNode }) {
  const [activeTab, setActiveTab] = useState<NavTabId>("dashboard");
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const { familyProfile, updateFamilyProfile } = useFamilyProfile();
  const {
    selectedScenarioId,
    scenario,
    isLoadingLive,
    fetchLiveScenario,
    selectScenario: selectAqiScenario,
    setSelectedScenarioId,
  } = useAqiData("delhi-winter-peak");

  const selectScenario = useCallback(
    (id: ScenarioId) => {
      setStatusAnnouncement("");
      selectAqiScenario(id, getEffectiveCityFromProfile(familyProfile));
    },
    [familyProfile, selectAqiScenario]
  );

  const selectTab = useCallback((tab: NavTabId) => {
    setActiveTab(tab);
    setStatusAnnouncement(`Switched to ${TAB_LABELS[tab]} view.`);
  }, []);

  const saveProfile = useCallback(
    (updated: FamilyProfile, applyLocationLive: boolean) => {
      updateFamilyProfile(updated);
      setStatusAnnouncement("Family profile saved.");
      if (applyLocationLive) {
        setSelectedScenarioId("live");
        void fetchLiveScenario(getEffectiveCityFromProfile(updated), true);
      }
    },
    [fetchLiveScenario, setSelectedScenarioId, updateFamilyProfile]
  );

  const refreshLive = useCallback(() => {
    void fetchLiveScenario(getEffectiveCityFromProfile(familyProfile), true);
  }, [familyProfile, fetchLiveScenario]);

  const value = useMemo<VayuGuardContextValue>(
    () => ({
      scenario,
      selectedScenarioId,
      activeTab,
      familyProfile,
      isLoadingLive,
      statusAnnouncement,
      selectScenario,
      selectTab,
      saveProfile,
      refreshLive,
    }),
    [
      scenario,
      selectedScenarioId,
      activeTab,
      familyProfile,
      isLoadingLive,
      statusAnnouncement,
      selectScenario,
      selectTab,
      saveProfile,
      refreshLive,
    ]
  );

  return <VayuGuardContext.Provider value={value}>{children}</VayuGuardContext.Provider>;
}

/**
 * Consumes the shared VayuGuard application state context.
 */
export function useVayuGuard(): VayuGuardContextValue {
  const ctx = useContext(VayuGuardContext);
  if (!ctx) {
    throw new Error("useVayuGuard must be used inside a VayuGuardProvider.");
  }
  return ctx;
}
