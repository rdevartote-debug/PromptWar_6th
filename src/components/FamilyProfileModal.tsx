"use client";

import { useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { ProfileCommuteHomeBudget } from "@/components/profile/ProfileCommuteHomeBudget";
import { ProfileLocationAndHousehold } from "@/components/profile/ProfileLocationAndHousehold";
import { ModalShell } from "@/components/ui/ModalShell";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import type { FamilyProfile } from "@/lib/types";

interface FamilyProfileModalProps {
  isOpen: boolean;
  initialProfile: FamilyProfile;
  onClose: () => void;
  onSave: (profile: FamilyProfile, applyLocationLive: boolean) => void;
}

export function FamilyProfileModal({
  isOpen,
  initialProfile,
  onClose,
  onSave,
}: FamilyProfileModalProps) {
  const [draft, setDraft] = useState<FamilyProfile>(initialProfile);
  const [syncLiveCity, setSyncLiveCity] = useState(true);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap(isOpen, dialogRef, onClose);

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
    <ModalShell
      isOpen={isOpen}
      dialogRef={dialogRef}
      labelledBy="family-profile-title"
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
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
            Tailors health alerts, commute masking, and indoor air hacks to your home.
            Saved locally in your browser.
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

      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto px-6 py-5 space-y-6"
      >
        <ProfileLocationAndHousehold
          draft={draft}
          syncLiveCity={syncLiveCity}
          onChangeSyncLiveCity={setSyncLiveCity}
          onUpdateDraft={setDraft}
        />

        <ProfileCommuteHomeBudget draft={draft} onUpdateDraft={setDraft} />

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
    </ModalShell>
  );
}
