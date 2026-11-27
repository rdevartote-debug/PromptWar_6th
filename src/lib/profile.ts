import { getAqiTierTheme } from "./aqi";
import type {
  AirQualityScenario,
  BudgetPreference,
  CommuteMode,
  FamilyProfile,
  SensitiveGroupId,
  TailoredFamilyAlert,
} from "./types";

export const FAMILY_PROFILE_STORAGE_KEY = "vayuguard-family-profile-v1";

export const QUICK_PICK_CITIES = [
  "Delhi NCR",
  "Mumbai",
  "Kolkata",
  "Lucknow",
  "London",
  "Beijing",
  "Custom",
] as const;

export const SENSITIVE_GROUP_OPTIONS: Array<{
  id: SensitiveGroupId;
  label: string;
  shortLabel: string;
}> = [
  {
    id: "children-under-10",
    label: "Children under 10",
    shortLabel: "Children <10",
  },
  {
    id: "seniors-65-plus",
    label: "Seniors 65+",
    shortLabel: "Seniors 65+",
  },
  {
    id: "asthma-respiratory",
    label: "Asthma / Respiratory conditions",
    shortLabel: "Asthma / Respiratory",
  },
  {
    id: "pregnant-members",
    label: "Pregnant members",
    shortLabel: "Pregnant Member",
  },
];

export const COMMUTE_MODE_LABELS: Record<CommuteMode, string> = {
  car: "Car (Petrol/Diesel)",
  "two-wheeler": "Two-wheeler",
  "public-transit": "Public Transit/Metro",
  "walk-cycle": "Walk/Cycle",
  "work-from-home": "Work from Home",
};

export const BUDGET_LABELS: Record<BudgetPreference, string> = {
  "zero-cost-diy": "Zero-cost DIY",
  "budget-friendly": "Budget-friendly",
  "full-tech-hepa": "Full Tech/HEPA",
};

export const DEFAULT_FAMILY_PROFILE: FamilyProfile = {
  isConfigured: false,
  locationPreset: "Delhi NCR",
  customCity: "",
  totalMembers: 4,
  sensitiveGroups: ["children-under-10"],
  commuteMode: "public-transit",
  dwellingType: "apartment",
  cookingFuel: "lpg",
  ownsAirPurifier: false,
  hasCrossVentilation: true,
  budgetPreference: "budget-friendly",
};

const PROFILE_CHANGE_EVENT = "vayuguard-profile-change";
let cachedRawProfile: string | null | undefined;
let cachedParsedProfile: FamilyProfile = DEFAULT_FAMILY_PROFILE;

export function loadFamilyProfile(): FamilyProfile {
  if (typeof window === "undefined") return DEFAULT_FAMILY_PROFILE;
  try {
    const raw = window.localStorage.getItem(FAMILY_PROFILE_STORAGE_KEY);
    if (raw === cachedRawProfile) {
      return cachedParsedProfile;
    }
    cachedRawProfile = raw;
    if (!raw) {
      cachedParsedProfile = DEFAULT_FAMILY_PROFILE;
      return cachedParsedProfile;
    }
    const parsed = JSON.parse(raw) as Partial<FamilyProfile>;
    cachedParsedProfile = {
      ...DEFAULT_FAMILY_PROFILE,
      ...parsed,
      sensitiveGroups: Array.isArray(parsed.sensitiveGroups)
        ? parsed.sensitiveGroups
        : DEFAULT_FAMILY_PROFILE.sensitiveGroups,
    };
    return cachedParsedProfile;
  } catch {
    return DEFAULT_FAMILY_PROFILE;
  }
}

export function saveFamilyProfile(profile: FamilyProfile): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(profile);
    window.localStorage.setItem(FAMILY_PROFILE_STORAGE_KEY, serialized);
    cachedRawProfile = serialized;
    cachedParsedProfile = profile;
    window.dispatchEvent(new Event(PROFILE_CHANGE_EVENT));
  } catch {
    // Ignore storage quota issues
  }
}

export function subscribeToFamilyProfile(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener(PROFILE_CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(PROFILE_CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function getFamilyProfileServerSnapshot(): FamilyProfile {
  return DEFAULT_FAMILY_PROFILE;
}

export function getEffectiveCityFromProfile(
  profile: FamilyProfile
): string | null {
  if (!profile.isConfigured) return null;
  if (profile.locationPreset === "Custom") {
    return profile.customCity.trim() || null;
  }
  return profile.locationPreset;
}

/**
 * Computes a personalized alert badge & action bullets combining live AQI telemetry
 * with the household's sensitive groups, commute mode, home setup, and budget tier.
 */
export function buildTailoredFamilyAlert(
  scenario: AirQualityScenario,
  profile: FamilyProfile
): TailoredFamilyAlert {
  const pm25 = scenario.pollutants.pm25;
  const tier = getAqiTierTheme(scenario.aqi, pm25);
  const { bestWindow } = scenario.ventilationAnalysis;

  const activeGroups = SENSITIVE_GROUP_OPTIONS.filter((g) =>
    profile.sensitiveGroups.includes(g.id)
  ).map((g) => g.shortLabel);

  const hasAsthma = profile.sensitiveGroups.includes("asthma-respiratory");
  const hasKids = profile.sensitiveGroups.includes("children-under-10");
  const hasSeniors = profile.sensitiveGroups.includes("seniors-65-plus");
  const hasPregnant = profile.sensitiveGroups.includes("pregnant-members");

  let severityBadge = `${tier.label} Household Watch`;
  if (pm25 > 120 && activeGroups.length > 0) {
    severityBadge = `High Priority · ${activeGroups.slice(0, 2).join(" & ")}`;
  } else if (pm25 > 60 && activeGroups.length > 0) {
    severityBadge = `Sensitive Watch · ${activeGroups[0]}`;
  } else if (!profile.isConfigured) {
    severityBadge = "Default Household Profile";
  }

  let headline = `${profile.totalMembers}-member household (${COMMUTE_MODE_LABELS[profile.commuteMode]}): `;
  if (pm25 > 250) {
    headline +=
      activeGroups.length > 0
        ? `Strict indoor stay recommended for ${activeGroups.join(", ")}.`
        : "Avoid outdoor exertion and seal indoor living rooms immediately.";
  } else if (pm25 > 120) {
    headline +=
      hasAsthma || hasKids
        ? "Keep children and respiratory-sensitive members indoors outside the afternoon mixing window."
        : "Minimize outdoor transit exposure and filter main sleeping quarters.";
  } else if (pm25 > 60) {
    headline +=
      "Pace outdoor exertion and use respiratory protection during peak commute windows.";
  } else {
    headline +=
      "Conditions support normal routines; monitor road-corridor spikes if commuting openly.";
  }

  const bullets: string[] = [];

  // Commute-specific bullet
  if (profile.commuteMode === "two-wheeler" || profile.commuteMode === "walk-cycle") {
    bullets.push(
      pm25 > 60
        ? `${COMMUTE_MODE_LABELS[profile.commuteMode]} exposure is high: wear a tight-seal N95/FFP2 respirator and eye protection.`
        : `${COMMUTE_MODE_LABELS[profile.commuteMode]} is safe right now; avoid idling behind diesel buses.`
    );
  } else if (profile.commuteMode === "car") {
    bullets.push(
      pm25 > 60
        ? "Switch car cabin HVAC to internal recirculation mode and check cabin filter seal."
        : "Use recirculation on congested arterial roads."
    );
  } else if (profile.commuteMode === "public-transit") {
    bullets.push(
      pm25 > 120
        ? "Wear a fitted N95 on open platforms and last-mile walks; prefer enclosed AC metro cars."
        : "Keep an N95 handy for crowded outdoor bus/station transfers."
    );
  } else {
    bullets.push(
      `Work from Home advantage: keep workspace sealed during lockdown peaks and air out only ${bestWindow.startHour}–${bestWindow.endHour}.`
    );
  }

  // Home + Cooking + Purifier + Budget bullet
  if (profile.cookingFuel === "biomass") {
    bullets.push(
      "Biomass cooking adds indoor PM2.5 rapidly: maximize kitchen exhaust or ventilate during cooking even on high-smog days."
    );
  } else if (profile.cookingFuel === "lpg" && !profile.ownsAirPurifier) {
    bullets.push(
      `Run kitchen chimney/exhaust while cooking LPG and cross-ventilate briefly (${bestWindow.startHour}–${bestWindow.endHour}).`
    );
  }

  if (!profile.ownsAirPurifier && pm25 > 60) {
    if (profile.budgetPreference === "zero-cost-diy") {
      bullets.push(
        "Zero-cost DIY hack: wet-mop floors instead of dry sweeping and seal door gaps with damp rolled towels during peaks."
      );
    } else if (profile.budgetPreference === "budget-friendly") {
      bullets.push(
        "Budget hack: pair a box fan with a taped MERV-13 / HEPA replacement filter in the main bedroom."
      );
    } else {
      bullets.push(
        "Tech recommendation: deploy a True HEPA H13 purifier sized for ≥4 ACH in bedrooms."
      );
    }
  } else if (profile.ownsAirPurifier) {
    bullets.push(
      pm25 > 120
        ? "Run your air purifier continuously on High/Auto in the primary bedroom and keep doors closed."
        : "Run your purifier on Sleep/Medium mode overnight."
    );
  }

  if (hasSeniors || hasPregnant) {
    bullets.push(
      "Keep indoor hydration up and check pulse-ox / respiratory comfort for seniors and pregnant family members."
    );
  }

  return {
    severityBadge,
    headline,
    bullets: bullets.slice(0, 3),
  };
}
