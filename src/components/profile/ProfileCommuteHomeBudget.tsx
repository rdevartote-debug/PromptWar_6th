"use client";

import {
  Bike,
  Building2,
  Car,
  Flame,
  Footprints,
  Home,
  Laptop,
  TrainFront,
  Wind,
} from "lucide-react";
import { ProfileBudgetSection } from "@/components/profile/ProfileBudgetSection";
import { COMMUTE_MODE_LABELS } from "@/lib/profile";
import type {
  CommuteMode,
  CookingFuel,
  DwellingType,
  FamilyProfile,
} from "@/lib/types";

interface ProfileCommuteHomeBudgetProps {
  draft: FamilyProfile;
  onUpdateDraft: (updater: (prev: FamilyProfile) => FamilyProfile) => void;
}

const COMMUTE_OPTIONS: Array<{
  id: CommuteMode;
  label: string;
  icon: typeof Car;
}> = [
  { id: "car", label: COMMUTE_MODE_LABELS.car, icon: Car },
  { id: "two-wheeler", label: COMMUTE_MODE_LABELS["two-wheeler"], icon: Bike },
  {
    id: "public-transit",
    label: COMMUTE_MODE_LABELS["public-transit"],
    icon: TrainFront,
  },
  {
    id: "walk-cycle",
    label: COMMUTE_MODE_LABELS["walk-cycle"],
    icon: Footprints,
  },
  {
    id: "work-from-home",
    label: COMMUTE_MODE_LABELS["work-from-home"],
    icon: Laptop,
  },
];

const COOKING_FUELS: Array<{ id: CookingFuel; label: string }> = [
  { id: "lpg", label: "LPG Gas" },
  { id: "induction", label: "Induction / Electric" },
  { id: "biomass", label: "Biomass / Solid Fuel" },
];

const DWELLING_OPTIONS: Array<{
  id: DwellingType;
  label: string;
  icon: typeof Home;
}> = [
  { id: "apartment", label: "Apartment", icon: Building2 },
  { id: "independent-house", label: "Independent", icon: Home },
];

function resolveCookingFuel(value: string): CookingFuel {
  const found = COOKING_FUELS.find((f) => f.id === value);
  return found ? found.id : "lpg";
}

export function ProfileCommuteHomeBudget({
  draft,
  onUpdateDraft,
}: ProfileCommuteHomeBudgetProps) {
  return (
    <>
      <section className="space-y-2.5 border-t border-slate-100 pt-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
          <Car className="h-3.5 w-3.5 text-slate-500" />
          <span>3. Daily Commute &amp; Mobility</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {COMMUTE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = draft.commuteMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    commuteMode: opt.id,
                  }))
                }
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                  selected
                    ? "border-slate-900 bg-slate-900 text-white font-medium"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3 border-t border-slate-100 pt-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
          <Home className="h-3.5 w-3.5 text-slate-500" />
          <span>4. Home Environment</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-slate-500">
              Dwelling Type
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DWELLING_OPTIONS.map((d) => {
                const Icon = d.icon;
                const active = draft.dwellingType === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        dwellingType: d.id,
                      }))
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{d.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-cooking-fuel"
              className="block text-[11px] font-medium text-slate-500"
            >
              Cooking Fuel
            </label>
            <div className="relative">
              <Flame
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <select
                id="profile-cooking-fuel"
                value={draft.cookingFuel}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    cookingFuel: resolveCookingFuel(e.target.value),
                  }))
                }
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
              >
                {COOKING_FUELS.map((fuel) => (
                  <option key={fuel.id} value={fuel.id}>
                    {fuel.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            aria-pressed={draft.ownsAirPurifier}
            onClick={() =>
              onUpdateDraft((prev) => ({
                ...prev,
                ownsAirPurifier: !prev.ownsAirPurifier,
              }))
            }
            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs cursor-pointer ${
              draft.ownsAirPurifier
                ? "border-emerald-300 bg-emerald-50/70 text-emerald-900 font-medium"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <span>Air Purifier Owned</span>
            <span className="font-mono font-semibold">
              {draft.ownsAirPurifier ? "YES" : "NO"}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={draft.hasCrossVentilation}
            onClick={() =>
              onUpdateDraft((prev) => ({
                ...prev,
                hasCrossVentilation: !prev.hasCrossVentilation,
              }))
            }
            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs cursor-pointer ${
              draft.hasCrossVentilation
                ? "border-slate-900 bg-slate-50 text-slate-900 font-medium"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Wind className="h-3.5 w-3.5 text-slate-400" />
              Cross-ventilation Access
            </span>
            <span className="font-mono font-semibold">
              {draft.hasCrossVentilation ? "YES" : "NO"}
            </span>
          </button>
        </div>
      </section>

      <ProfileBudgetSection
        budgetPreference={draft.budgetPreference}
        onUpdateDraft={onUpdateDraft}
      />
    </>
  );
}
