"use client";

import { useRef } from "react";
import { motion } from "framer-motion";
import {
  Compass,
  FlaskConical,
  LayoutDashboard,
  ShieldCheck,
  Users,
  Wind,
} from "lucide-react";
import {
  MobileBottomNav,
  type NavTabItem,
} from "@/components/nav/MobileBottomNav";
import { TopNavControls } from "@/components/nav/TopNavControls";
import { getAqiTierTheme } from "@/lib/calculations";
import type {
  AirQualityScenario,
  FamilyProfile,
  NavTabId,
  ScenarioId,
} from "@/lib/types";

interface TopNavProps {
  scenario: AirQualityScenario;
  selectedScenarioId: ScenarioId;
  activeTab: NavTabId;
  familyProfile: FamilyProfile;
  isCopilotOpen: boolean;
  isLoadingLive: boolean;
  onSelectScenario: (id: ScenarioId) => void;
  onSelectTab: (tab: NavTabId) => void;
  onOpenProfileModal: () => void;
  onToggleCopilot: () => void;
  onRefreshLive: () => void;
}

const NAV_TABS: ReadonlyArray<NavTabItem> = [
  {
    id: "dashboard",
    label: "Dashboard",
    mobileLabel: "Home",
    icon: LayoutDashboard,
  },
  {
    id: "routine",
    label: "Daily Routine",
    mobileLabel: "Routine",
    icon: Compass,
  },
  {
    id: "indoor-lab",
    label: "Indoor Air Lab",
    mobileLabel: "Indoor",
    icon: FlaskConical,
  },
  {
    id: "community-shield",
    label: "Community Shield",
    mobileLabel: "Shield",
    icon: Users,
  },
];

export function TopNav({
  scenario,
  selectedScenarioId,
  activeTab,
  familyProfile,
  isCopilotOpen,
  isLoadingLive,
  onSelectScenario,
  onSelectTab,
  onOpenProfileModal,
  onToggleCopilot,
  onRefreshLive,
}: TopNavProps) {
  const theme = getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleTabKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % NAV_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + NAV_TABS.length) % NAV_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = NAV_TABS.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const targetTab = NAV_TABS[nextIndex];
    if (targetTab) {
      onSelectTab(targetTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <motion.div
          className="h-1.5 w-full"
          initial={false}
          animate={{ backgroundColor: theme.accentHex }}
          transition={{ duration: 0.45, ease: "easeInOut" }}
          aria-label={`Current AQI severity bar: ${theme.label}`}
        />

        <motion.div
          initial={false}
          animate={{ backgroundColor: theme.headerTintRgba }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 sm:py-3">
              {/* Brand Logo */}
              <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                <div className="relative flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-900 text-white shadow-xs">
                  <Wind className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
                  <motion.span
                    initial={false}
                    animate={{ backgroundColor: theme.accentHex }}
                    transition={{ duration: 0.4 }}
                    className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm sm:text-base font-semibold tracking-tight text-slate-900">
                      VayuGuard AI
                    </span>
                    <span className="hidden sm:inline-flex items-center rounded border border-slate-200/80 bg-white/80 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-600">
                      Smog Guide
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 hidden sm:block">
                    Helping Families Navigate Winter Smog
                  </p>
                </div>
              </div>

              <TopNavControls
                scenario={scenario}
                theme={theme}
                selectedScenarioId={selectedScenarioId}
                familyProfile={familyProfile}
                isCopilotOpen={isCopilotOpen}
                isLoadingLive={isLoadingLive}
                onSelectScenario={onSelectScenario}
                onOpenProfileModal={onOpenProfileModal}
                onToggleCopilot={onToggleCopilot}
                onRefreshLive={onRefreshLive}
              />
            </div>

            {/* Desktop Navigation Tabs Row */}
            <div className="hidden md:flex items-center justify-between border-t border-slate-200/70">
              <nav aria-label="Primary">
                <div role="tablist" className="flex items-center gap-1 py-1.5">
                  {NAV_TABS.map((tab, index) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        ref={(el) => {
                          tabRefs.current[index] = el;
                        }}
                        id={`tab-${tab.id}`}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-controls={`tabpanel-${tab.id}`}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => onSelectTab(tab.id)}
                        onKeyDown={(e) => handleTabKeyDown(e, index)}
                        className={`relative inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium active:scale-[0.98] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 ${isActive
                          ? "text-white"
                          : "text-slate-600 hover:bg-white/80 hover:text-slate-900"
                          }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="desktop-active-tab-pill"
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 32,
                            }}
                            className="absolute inset-0 rounded-md bg-slate-900 shadow-xs"
                          />
                        )}
                        <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </nav>

              <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-600">
                <ShieldCheck className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>{scenario.updatedAtLabel}</span>
              </div>
            </div>
          </div>
        </motion.div>
      </header>

      <MobileBottomNav
        tabs={NAV_TABS}
        activeTab={activeTab}
        isCopilotOpen={isCopilotOpen}
        onSelectTab={onSelectTab}
        onToggleCopilot={onToggleCopilot}
      />
    </>
  );
}
