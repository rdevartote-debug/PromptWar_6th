"use client";

import { Wallet } from "lucide-react";
import { BUDGET_LABELS } from "@/lib/profile";
import type { BudgetPreference, FamilyProfile } from "@/lib/types";

interface ProfileBudgetSectionProps {
  budgetPreference: BudgetPreference;
  onUpdateDraft: (updater: (prev: FamilyProfile) => FamilyProfile) => void;
}

const BUDGET_OPTIONS: Array<{
  id: BudgetPreference;
  label: string;
  desc: string;
}> = [
  {
    id: "zero-cost-diy",
    label: BUDGET_LABELS["zero-cost-diy"],
    desc: "Wet mopping, towel door seals & timed ventilation",
  },
  {
    id: "budget-friendly",
    label: BUDGET_LABELS["budget-friendly"],
    desc: "DIY box-fan MERV-13 / HEPA filter & N95 kits",
  },
  {
    id: "full-tech-hepa",
    label: BUDGET_LABELS["full-tech-hepa"],
    desc: "Dedicated True HEPA H13 purifiers & PM2.5 monitors",
  },
];

/**
 * Budget tier preference selector for personalized indoor air quality hacks.
 */
export function ProfileBudgetSection({
  budgetPreference,
  onUpdateDraft,
}: ProfileBudgetSectionProps) {
  return (
    <section className="space-y-2.5 border-t border-slate-100 pt-5">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
        <Wallet className="h-3.5 w-3.5 text-slate-500" />
        <span>5. Budget Preference for Hacks</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {BUDGET_OPTIONS.map((b) => {
          const selected = budgetPreference === b.id;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() =>
                onUpdateDraft((prev) => ({
                  ...prev,
                  budgetPreference: b.id,
                }))
              }
              className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                selected
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-800 hover:border-slate-400"
              }`}
            >
              <p className="text-xs font-semibold">{b.label}</p>
              <p
                className={`mt-1 text-[11px] leading-snug ${
                  selected ? "text-slate-200" : "text-slate-600"
                }`}
              >
                {b.desc}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
