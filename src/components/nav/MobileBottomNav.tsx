"use client";

import type { LucideIcon } from "lucide-react";
import { MessageSquareText } from "lucide-react";
import type { NavTabId } from "@/lib/types";

export interface NavTabItem {
  id: NavTabId;
  label: string;
  mobileLabel: string;
  icon: LucideIcon;
}

interface MobileBottomNavProps {
  tabs: ReadonlyArray<NavTabItem>;
  activeTab: NavTabId;
  isCopilotOpen: boolean;
  onSelectTab: (tab: NavTabId) => void;
  onToggleCopilot: () => void;
}

export function MobileBottomNav({
  tabs,
  activeTab,
  isCopilotOpen,
  onSelectTab,
  onToggleCopilot,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md px-1 py-1.5 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]"
    >
      <div className="grid grid-cols-5 gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={`mob-${tab.id}`}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => onSelectTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium active:scale-95 transition-all cursor-pointer ${
                isActive
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.mobileLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={onToggleCopilot}
          aria-expanded={isCopilotOpen}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium active:scale-95 transition-all cursor-pointer ${
            isCopilotOpen
              ? "bg-slate-900 text-white"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          <MessageSquareText className="h-4 w-4" aria-hidden="true" />
          <span>Copilot</span>
        </button>
      </div>
    </nav>
  );
}
