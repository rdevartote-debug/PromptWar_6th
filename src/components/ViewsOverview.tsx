"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { SlidersHorizontal } from "lucide-react";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import { DashboardHeroCard } from "@/components/dashboard/DashboardHeroCard";
import { HourlySmogChartCard } from "@/components/dashboard/HourlySmogChartCard";
import { ImmediateActionsCard } from "@/components/dashboard/ImmediateActionsCard";
import { RoutineSkeleton } from "@/components/routine/RoutineSkeleton";
import { getAqiTierTheme, getCigaretteEquivalent } from "@/lib/calculations";
import { buildTailoredFamilyAlert } from "@/lib/profile";
import type { AirQualityScenario, FamilyProfile, NavTabId } from "@/lib/types";

interface ViewsOverviewProps {
  scenario: AirQualityScenario;
  activeTab: NavTabId;
  familyProfile: FamilyProfile;
  onOpenCopilot: () => void;
  onOpenProfileModal: () => void;
}

function PanelSkeleton() {
  return (
    <div
      aria-busy="true"
      className="space-y-4 animate-pulse"
    >
      <div className="h-36 rounded-2xl border border-slate-200 bg-white" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-44 rounded-2xl border border-slate-200 bg-white" />
        <div className="h-44 rounded-2xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}

const LazyDailyRoutineView = dynamic(
  () =>
    import("@/components/DailyRoutineView").then(
      (mod) => mod.DailyRoutineView
    ),
  { ssr: false, loading: () => <RoutineSkeleton /> }
);

const LazyIndoorAirLabView = dynamic(
  () =>
    import("@/components/IndoorAirLabView").then(
      (mod) => mod.IndoorAirLabView
    ),
  { ssr: false, loading: () => <PanelSkeleton /> }
);

const LazyCommunityShieldView = dynamic(
  () =>
    import("@/components/CommunityShieldView").then(
      (mod) => mod.CommunityShieldView
    ),
  { ssr: false, loading: () => <PanelSkeleton /> }
);

export function ViewsOverview({
  scenario,
  activeTab,
  familyProfile,
  onOpenCopilot,
  onOpenProfileModal,
}: ViewsOverviewProps) {
  const theme = useMemo(
    () => getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25),
    [scenario.aqi, scenario.pollutants.pm25]
  );

  const cigs = useMemo(
    () => getCigaretteEquivalent(scenario.pollutants.pm25),
    [scenario.pollutants.pm25]
  );

  const familyAlert = useMemo(
    () => buildTailoredFamilyAlert(scenario, familyProfile),
    [scenario, familyProfile]
  );

  const pollutantCards = useMemo(
    () => [
      { label: "PM2.5", value: `${scenario.pollutants.pm25}`, unit: "µg/m³" },
      { label: "PM10", value: `${scenario.pollutants.pm10}`, unit: "µg/m³" },
      { label: "NO₂", value: `${scenario.pollutants.no2}`, unit: "µg/m³" },
      { label: "O₃", value: `${scenario.pollutants.o3}`, unit: "µg/m³" },
      { label: "CO", value: `${scenario.pollutants.co}`, unit: "mg/m³" },
      { label: "SO₂", value: `${scenario.pollutants.so2}`, unit: "µg/m³" },
    ],
    [scenario.pollutants]
  );

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={activeTab}
        id={`tabpanel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.16, ease: "easeOut" }}
      >
        {activeTab === "routine" && (
          <SectionErrorBoundary title="Daily Routine could not be displayed.">
            <LazyDailyRoutineView
              scenario={scenario}
              familyProfile={familyProfile}
              onOpenProfileModal={onOpenProfileModal}
            />
          </SectionErrorBoundary>
        )}

        {activeTab === "indoor-lab" && (
          <SectionErrorBoundary title="Indoor Air Lab could not be displayed.">
            <LazyIndoorAirLabView
              scenario={scenario}
              familyProfile={familyProfile}
              onOpenProfileModal={onOpenProfileModal}
            />
          </SectionErrorBoundary>
        )}

        {activeTab === "community-shield" && (
          <SectionErrorBoundary title="Community Shield could not be displayed.">
            <LazyCommunityShieldView
              scenario={scenario}
              familyProfile={familyProfile}
            />
          </SectionErrorBoundary>
        )}

        {activeTab === "dashboard" && (
          <section className="space-y-6">
            {!familyProfile.isConfigured && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 shrink-0">
                    <SlidersHorizontal className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Personalize VayuGuard for your household
                    </p>
                    <p className="text-xs text-slate-600">
                      Set your city, sensitive family members, commute mode, and indoor purifier setup for tailored risk alerts.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenProfileModal}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Configure Family Profile</span>
                </button>
              </div>
            )}

            <DashboardHeroCard
              scenario={scenario}
              theme={theme}
              cigaretteEquivalent={cigs}
              familyAlert={familyAlert}
              familyProfile={familyProfile}
              onOpenProfileModal={onOpenProfileModal}
            />

            <div className="grid gap-6 lg:grid-cols-3">
              <SectionErrorBoundary title="Hourly smog chart unavailable.">
                <HourlySmogChartCard scenario={scenario} theme={theme} />
              </SectionErrorBoundary>
              <ImmediateActionsCard
                scenario={scenario}
                theme={theme}
                onOpenCopilot={onOpenCopilot}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {pollutantCards.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold tracking-tight tabular-nums text-slate-900">
                    {item.value}{" "}
                    <span className="text-[11px] font-normal text-slate-500">
                      {item.unit}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
