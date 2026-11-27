"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bike,
  Building2,
  Car,
  Check,
  Flame,
  Footprints,
  Home,
  Laptop,
  MapPin,
  Minus,
  Plus,
  ShieldAlert,
  TrainFront,
  Users,
  Wallet,
  Wind,
  X,
} from "lucide-react";
import {
  BUDGET_LABELS,
  COMMUTE_MODE_LABELS,
  QUICK_PICK_CITIES,
  SENSITIVE_GROUP_OPTIONS,
} from "@/lib/profile";
import type {
  BudgetPreference,
  CommuteMode,
  CookingFuel,
  DwellingType,
  FamilyProfile,
  SensitiveGroupId,
} from "@/lib/types";

interface FamilyProfileModalProps {
  isOpen: boolean;
  initialProfile: FamilyProfile;
  onClose: () => void;
  onSave: (profile: FamilyProfile, applyLocationLive: boolean) => void;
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

export function FamilyProfileModal({
  isOpen,
  initialProfile,
  onClose,
  onSave,
}: FamilyProfileModalProps) {
  const [draft, setDraft] = useState<FamilyProfile>(initialProfile);
  const [syncLiveCity, setSyncLiveCity] = useState(true);

  function toggleSensitiveGroup(id: SensitiveGroupId) {
    setDraft((prev) => {
      const exists = prev.sensitiveGroups.includes(id);
      return {
        ...prev,
        sensitiveGroups: exists
          ? prev.sensitiveGroups.filter((g) => g !== id)
          : [...prev.sensitiveGroups, id],
      };
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const updated: FamilyProfile = {
      ...draft,
      isConfigured: true,
      updatedAt: new Date().toISOString(),
    };
    onSave(updated, syncLiveCity);
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="family-profile-title"
            className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-200 bg-slate-50/70 px-6 py-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Household Risk Calibration
                </span>
                <h2
                  id="family-profile-title"
                  className="mt-0.5 text-lg font-semibold text-slate-900"
                >
                  Family &amp; Lifestyle Profile
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Tailors health alerts, commute masking, and indoor air hacks to your home. Saved locally in your browser.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Family Profile modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form Body */}
            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-6"
            >
              {/* 1. Location */}
              <section className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
                  <MapPin className="h-3.5 w-3.5 text-slate-500" />
                  <span>1. Primary Location</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_PICK_CITIES.map((city) => {
                    const selected = draft.locationPreset === city;
                    return (
                      <button
                        key={city}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            locationPreset: city,
                          }))
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                        }`}
                      >
                        {city}
                      </button>
                    );
                  })}
                </div>

                {draft.locationPreset === "Custom" && (
                  <div className="pt-1">
                    <input
                      type="text"
                      value={draft.customCity}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          customCity: e.target.value,
                        }))
                      }
                      placeholder="Enter any city name (e.g., Gurugram, Lahore, Pune, Paris)..."
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                    />
                  </div>
                )}

                <label className="flex items-center gap-2 pt-1 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={syncLiveCity}
                    onChange={(e) => setSyncLiveCity(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <span>
                    Fetch live Open-Meteo air quality for this city on save
                  </span>
                </label>
              </section>

              {/* 2. Household Composition */}
              <section className="space-y-3 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
                    <Users className="h-3.5 w-3.5 text-slate-500" />
                    <span>2. Household Composition</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-600">Members:</span>
                    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            totalMembers: Math.max(1, prev.totalMembers - 1),
                          }))
                        }
                        aria-label="Decrease household members"
                        className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-8 text-center font-mono text-xs font-semibold tabular-nums text-slate-900">
                        {draft.totalMembers}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            totalMembers: Math.min(12, prev.totalMembers + 1),
                          }))
                        }
                        aria-label="Increase household members"
                        className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {SENSITIVE_GROUP_OPTIONS.map((group) => {
                    const checked = draft.sensitiveGroups.includes(group.id);
                    return (
                      <label
                        key={group.id}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                          checked
                            ? "border-slate-900 bg-slate-50 text-slate-900 font-medium"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSensitiveGroup(group.id)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                        />
                        <ShieldAlert className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>{group.label}</span>
                      </label>
                    );
                  })}
                </div>
              </section>

              {/* 3. Daily Commute & Mobility */}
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
                          setDraft((prev) => ({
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

              {/* 4. Home Environment */}
              <section className="space-y-3 border-t border-slate-100 pt-5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
                  <Home className="h-3.5 w-3.5 text-slate-500" />
                  <span>4. Home Environment</span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {/* Dwelling Type */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-slate-500">
                      Dwelling Type
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: "apartment", label: "Apartment", icon: Building2 },
                          {
                            id: "independent-house",
                            label: "Independent",
                            icon: Home,
                          },
                        ] as Array<{
                          id: DwellingType;
                          label: string;
                          icon: typeof Home;
                        }>
                      ).map((d) => {
                        const Icon = d.icon;
                        const active = draft.dwellingType === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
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

                  {/* Cooking Fuel */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-slate-500">
                      Cooking Fuel
                    </p>
                    <div className="relative">
                      <Flame className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <select
                        value={draft.cookingFuel}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            cookingFuel: e.target.value as CookingFuel,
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

                {/* Purifier & Cross-ventilation toggles */}
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    aria-pressed={draft.ownsAirPurifier}
                    onClick={() =>
                      setDraft((prev) => ({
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
                      setDraft((prev) => ({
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

              {/* 5. Budget Preference */}
              <section className="space-y-2.5 border-t border-slate-100 pt-5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
                  <Wallet className="h-3.5 w-3.5 text-slate-500" />
                  <span>5. Budget Preference for Hacks</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {BUDGET_OPTIONS.map((b) => {
                    const selected = draft.budgetPreference === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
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

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Save Family Profile</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
