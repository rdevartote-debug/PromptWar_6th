"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  getFamilyProfileServerSnapshot,
  loadFamilyProfile,
  saveFamilyProfile,
  subscribeToFamilyProfile,
} from "@/lib/profile";
import type { FamilyProfile } from "@/lib/types";

/**
 * Subscribes to the persisted FamilyProfile in localStorage using
 * `useSyncExternalStore` for SSR-safe hydration and cross-tab sync.
 */
export function useFamilyProfile(): {
  familyProfile: FamilyProfile;
  updateFamilyProfile: (profile: FamilyProfile) => void;
} {
  const familyProfile = useSyncExternalStore(
    subscribeToFamilyProfile,
    loadFamilyProfile,
    getFamilyProfileServerSnapshot
  );

  const updateFamilyProfile = useCallback((profile: FamilyProfile) => {
    saveFamilyProfile(profile);
  }, []);

  return { familyProfile, updateFamilyProfile };
}
