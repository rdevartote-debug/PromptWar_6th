import type { CommunityPledge, PledgeCategory } from "./types";

export const COMMUNITY_PLEDGES_STORAGE_KEY = "vayuguard-community-pledges-v1";
const PLEDGES_CHANGE_EVENT = "vayuguard-pledges-change";

export const PLEDGE_CATEGORIES: PledgeCategory[] = [
  "Mobility & Carpool",
  "Waste & Burning Watch",
  "Dust Suppression",
  "Air Monitoring",
  "School & Elder Care",
];

export const DEFAULT_COMMUNITY_PLEDGES: CommunityPledge[] = [
  {
    id: "pledge-school-carpool",
    title: "School-Run Carpool Pod",
    category: "Mobility & Carpool",
    neighborhood: "Sector & School Gate Corridor",
    description:
      "Pair 3–4 nearby families per morning school run to cut cold-start idling outside school gates between 07:15 and 08:30 AM.",
    participants: 48,
    joined: false,
    impactTag: "−18% school-gate tailpipe PM2.5",
  },
  {
    id: "pledge-waste-watch",
    title: "Zero Open-Waste Burning Watch",
    category: "Waste & Burning Watch",
    neighborhood: "Park Perimeter & Market Lanes",
    description:
      "Commit to zero dry-leaf, garden-trim, or night watchman bonfires; route green waste to municipal compost bins and alert RWA security.",
    participants: 63,
    joined: false,
    impactTag: "Prevents acute biomass soot spikes",
  },
  {
    id: "pledge-wet-sprinkling",
    title: "Apartment Dust-Suppression Wet-Sprinkling Drive",
    category: "Dust Suppression",
    neighborhood: "Driveways & Construction Edges",
    description:
      "Coordinate morning treated-water misting on society driveways and mandate wet-sweeping instead of dry brooming.",
    participants: 34,
    joined: false,
    impactTag: "−25% coarse road-dust PM10",
  },
  {
    id: "pledge-sensor-network",
    title: "Shared Air-Quality Sensor Network",
    category: "Air Monitoring",
    neighborhood: "Block Rooftops & School Yards",
    description:
      "Pool low-cost calibrated PM2.5 monitors across blocks to alert parents before evening thermal inversion traps descend.",
    participants: 29,
    joined: false,
    impactTag: "Hyperlocal 15-min inversion alerts",
  },
];

let cachedRawPledges: string | null | undefined;
let cachedParsedPledges: CommunityPledge[] = DEFAULT_COMMUNITY_PLEDGES;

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
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      cachedParsedPledges = DEFAULT_COMMUNITY_PLEDGES;
      return cachedParsedPledges;
    }
    cachedParsedPledges = parsed as CommunityPledge[];
    return cachedParsedPledges;
  } catch {
    return DEFAULT_COMMUNITY_PLEDGES;
  }
}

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

export function getCommunityPledgesServerSnapshot(): CommunityPledge[] {
  return DEFAULT_COMMUNITY_PLEDGES;
}

export interface CollectiveImpactMetrics {
  households: number;
  weeklyTailpipePm25Kg: number;
  weeklyCo2Tons: number;
  equivalentCarsOffRoad: number;
  chartSeries: Array<{
    tier: string;
    pm25KgWeek: number;
    co2TonsWeek: number;
    isSelected?: boolean;
  }>;
}

/**
 * Estimates neighborhood-scale impact when N households adopt daily low-emission swaps:
 * - ~5.2 g tailpipe PM2.5 avoided per household/day (~36.4 g/week)
 * - ~4.2 kg CO2 avoided per household/day (~29.4 kg/week)
 * - ~0.65 daily solo vehicle trips replaced per participating household
 */
export function computeCollectiveImpact(
  households: number
): CollectiveImpactMetrics {
  const clamped = Math.max(10, Math.min(5000, Math.round(households)));
  const calcPm25Kg = (n: number) => Number(((n * 5.2 * 7) / 1000).toFixed(1));
  const calcCo2Tons = (n: number) => Number(((n * 4.2 * 7) / 1000).toFixed(1));

  const chartSeries = [
    {
      tier: "100 Homes",
      pm25KgWeek: calcPm25Kg(100),
      co2TonsWeek: calcCo2Tons(100),
    },
    {
      tier: `Selected (${clamped})`,
      pm25KgWeek: calcPm25Kg(clamped),
      co2TonsWeek: calcCo2Tons(clamped),
      isSelected: true,
    },
    {
      tier: "2,500 Homes",
      pm25KgWeek: calcPm25Kg(2500),
      co2TonsWeek: calcCo2Tons(2500),
    },
    {
      tier: "5,000 Homes",
      pm25KgWeek: calcPm25Kg(5000),
      co2TonsWeek: calcCo2Tons(5000),
    },
  ];

  return {
    households: clamped,
    weeklyTailpipePm25Kg: calcPm25Kg(clamped),
    weeklyCo2Tons: calcCo2Tons(clamped),
    equivalentCarsOffRoad: Math.round(clamped * 0.65),
    chartSeries,
  };
}
