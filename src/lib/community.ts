import { z } from "zod";
import { COMMUNITY_PLEDGES_STORAGE_KEY } from "./constants";
import type { CommunityPledge } from "./types";

const PLEDGES_CHANGE_EVENT = "vayuguard-pledges-change";

export const DEFAULT_COMMUNITY_PLEDGES: CommunityPledge[] = [
  {
    id: "pledge-school-carpool",
    title: "School-Run Carpool Pod",
    category: "Mobility & Carpool",
    neighborhood: "Sector & School Gate Corridor",
    description:
      "Pair 3–4 nearby families for the 7:30 AM school drop-off so fewer cars idle outside the school gate.",
    participants: 48,
    joined: false,
    impactTag: "Cuts smoke outside school gates",
    personalHealthImpact:
      "Kids and parents breathe ~18% less exhaust smoke waiting at the school gate.",
    environmentalImpact:
      "Avoids ~3.2 kg CO₂ and ~4.8 g tailpipe PM2.5 per family each school day.",
  },
  {
    id: "pledge-waste-watch",
    title: "Zero Open-Waste Burning Watch",
    category: "Waste & Burning Watch",
    neighborhood: "Park Perimeter & Market Lanes",
    description:
      "Agree to zero dry-leaf, trash, or night bonfire burning; put garden trimmings in compost bins and alert RWA guards if smoke starts.",
    participants: 63,
    joined: false,
    impactTag: "Stops sudden toxic smoke plumes",
    personalHealthImpact:
      "Prevents sudden toxic smoke spikes from drifting into nearby ground-floor bedrooms.",
    environmentalImpact:
      "Stops ~15–25 g of biomass PM2.5 soot and black carbon per unburned pile.",
  },
  {
    id: "pledge-wet-sprinkling",
    title: "Apartment Dust-Suppression Wet-Sprinkling Drive",
    category: "Dust Suppression",
    neighborhood: "Driveways & Construction Edges",
    description:
      "Sprinkle water on society driveways each morning and use wet mops or wet-sweeping instead of dry brooms so dust stays down.",
    participants: 34,
    joined: false,
    impactTag: "Keeps road dust out of the air",
    personalHealthImpact:
      "Cuts coarse street dust (PM10) breathed during morning walks by ~25%.",
    environmentalImpact:
      "Traps settled heavy road dust on surfaces before wind and tires kick it airborne.",
  },
  {
    id: "pledge-sensor-network",
    title: "Shared Air-Quality Sensor Network",
    category: "Air Monitoring",
    neighborhood: "Block Rooftops & School Yards",
    description:
      "Share a few block air monitors across nearby homes and schools to warn parents right before evening smog settles in.",
    participants: 29,
    joined: false,
    impactTag: "Early alerts for families",
    personalHealthImpact:
      "Gives families a 15-minute warning to shut windows and shift kids indoors.",
    environmentalImpact:
      "Pinpoints local burning or idling hotspots so RWA teams can stop them fast.",
  },
];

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
