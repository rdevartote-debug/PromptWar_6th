"use client";

import { MapPin, Minus, Plus, ShieldAlert, Users } from "lucide-react";
import { QUICK_PICK_CITIES, SENSITIVE_GROUP_OPTIONS } from "@/lib/profile";
import type { FamilyProfile, SensitiveGroupId } from "@/lib/types";

interface ProfileLocationAndHouseholdProps {
  draft: FamilyProfile;
  syncLiveCity: boolean;
  onChangeSyncLiveCity: (checked: boolean) => void;
  onUpdateDraft: (updater: (prev: FamilyProfile) => FamilyProfile) => void;
}

export function ProfileLocationAndHousehold({
  draft,
  syncLiveCity,
  onChangeSyncLiveCity,
  onUpdateDraft,
}: ProfileLocationAndHouseholdProps) {
  function toggleSensitiveGroup(id: SensitiveGroupId) {
    onUpdateDraft((prev) => {
      const exists = prev.sensitiveGroups.includes(id);
      return {
        ...prev,
        sensitiveGroups: exists
          ? prev.sensitiveGroups.filter((g) => g !== id)
          : [...prev.sensitiveGroups, id],
      };
    });
  }

  return (
    <>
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
                  onUpdateDraft((prev) => ({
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
            <label htmlFor="custom-city-input" className="sr-only">
              Custom city name
            </label>
            <input
              id="custom-city-input"
              type="text"
              value={draft.customCity}
              maxLength={100}
              aria-invalid={draft.customCity.trim().length === 0}
              aria-describedby={
                draft.customCity.trim().length === 0
                  ? "custom-city-error"
                  : undefined
              }
              onChange={(e) =>
                onUpdateDraft((prev) => ({
                  ...prev,
                  customCity: e.target.value,
                }))
              }
              placeholder="Enter any city name (e.g., Gurugram, Lahore, Pune, Paris)..."
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
            {draft.customCity.trim().length === 0 && (
              <p
                id="custom-city-error"
                className="mt-1 text-[11px] text-rose-700"
              >
                Please enter a city name when Custom location is selected.
              </p>
            )}
          </div>
        )}

        <label className="flex items-center gap-2 pt-1 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={syncLiveCity}
            onChange={(e) => onChangeSyncLiveCity(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
          />
          <span>Fetch live Open-Meteo air quality for this city on save</span>
        </label>
      </section>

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
                  onUpdateDraft((prev) => ({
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
                  onUpdateDraft((prev) => ({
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
    </>
  );
}
