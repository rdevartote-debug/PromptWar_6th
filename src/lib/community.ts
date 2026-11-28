import { z } from "zod";
import mythsAndPledgesData from "@/data/myths-and-pledges.json";
import { COMMUNITY_PLEDGES_STORAGE_KEY } from "./constants";
import type { CommunityPledge, PledgeCategory } from "./types";

const PLEDGES_CHANGE_EVENT = "vayuguard-pledges-change";

const DEFAULT_COMMUNITY_PLEDGES: CommunityPledge[] = mythsAndPledgesData.pledges.map(
  (p) => ({
    ...p,
    category: p.category as PledgeCategory,
  })
);

const StoredPledgeSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: z.enum([
    "Mobility & Carpool",
    "Waste & Burning Watch",
    "Dust Suppression",
    "Air Monitoring",
    "School & Elder Care",
  ]),
  neighborhood: z.string(),
  description: z.string(),
  participants: z.number().int().min(0),
  joined: z.boolean(),
  impactTag: z.string(),
  personalHealthImpact: z.string().optional(),
  environmentalImpact: z.string().optional(),
  isCustom: z.boolean().optional(),
});

const StoredPledgesArraySchema = z.array(StoredPledgeSchema).min(1);

let cachedRawPledges: string | null | undefined;
let cachedParsedPledges: CommunityPledge[] = DEFAULT_COMMUNITY_PLEDGES;

/**
 * Loads and Zod-validates neighborhood pledges from browser localStorage
 * using a cached snapshot safe for React useSyncExternalStore.
 */
export function loadCommunityPledges(): CommunityPledge[] {
  if (typeof window === "undefined") return DEFAULT_COMMUNITY_PLEDGES;
  try {
    const raw = window.localStorage.getItem(COMMUNITY_PLEDGES_STORAGE_KEY);
    if (raw === cachedRawPledges) {
      return cachedParsedPledges;
    }
    cachedRawPledges = raw;
    if (!raw) {
      cachedParsedPledges = DEFAULT_COMMUNITY_PLEDGES;
      return cachedParsedPledges;
    }

    const parsedJson: unknown = JSON.parse(raw);
    const validated = StoredPledgesArraySchema.safeParse(parsedJson);
    if (!validated.success) {
      cachedParsedPledges = DEFAULT_COMMUNITY_PLEDGES;
      return cachedParsedPledges;
    }

    cachedParsedPledges = validated.data;
    return cachedParsedPledges;
  } catch {
    return DEFAULT_COMMUNITY_PLEDGES;
  }
}

/**
 * Persists neighborhood pledges to browser localStorage and broadcasts updates.
 */
export function saveCommunityPledges(pledges: CommunityPledge[]): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(pledges);
    window.localStorage.setItem(COMMUNITY_PLEDGES_STORAGE_KEY, serialized);
    cachedRawPledges = serialized;
    cachedParsedPledges = pledges;
    window.dispatchEvent(new Event(PLEDGES_CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Subscribes to local and cross-tab community pledge storage events.
 */
export function subscribeToCommunityPledges(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener(PLEDGES_CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(PLEDGES_CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

/**
 * Returns the deterministic SSR snapshot for community pledges hydration.
 */
export function getCommunityPledgesServerSnapshot(): CommunityPledge[] {
  return DEFAULT_COMMUNITY_PLEDGES;
}
