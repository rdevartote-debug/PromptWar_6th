import { z } from "zod";
import { getAqiTierTheme } from "./calculations";
import { FAMILY_PROFILE_STORAGE_KEY } from "./constants";
import type {
  AirQualityScenario,
  BudgetPreference,
  CommuteMode,
  FamilyProfile,
  SensitiveGroupId,
  TailoredFamilyAlert,
} from "./types";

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

const StoredFamilyProfileSchema = z.object({
  isConfigured: z.boolean().optional(),
  locationPreset: z.string().optional(),
  customCity: z.string().optional(),
  totalMembers: z.number().int().min(1).max(20).optional(),
  sensitiveGroups: z
    .array(
      z.enum([
        "children-under-10",
        "seniors-65-plus",
        "asthma-respiratory",
        "pregnant-members",
      ])
    )
    .optional(),
  commuteMode: z
    .enum([
      "car",
      "two-wheeler",
      "public-transit",
      "walk-cycle",
      "work-from-home",
    ])
    .optional(),
  dwellingType: z.enum(["apartment", "independent-house"]).optional(),
  cookingFuel: z.enum(["lpg", "induction", "biomass"]).optional(),
  ownsAirPurifier: z.boolean().optional(),
  hasCrossVentilation: z.boolean().optional(),
  budgetPreference: z
    .enum(["zero-cost-diy", "budget-friendly", "full-tech-hepa"])
    .optional(),
  updatedAt: z.string().optional(),
});

const PROFILE_CHANGE_EVENT = "vayuguard-profile-change";
let cachedRawProfile: string | null | undefined;
let cachedParsedProfile: FamilyProfile = DEFAULT_FAMILY_PROFILE;

/**
 * Loads and Zod-validates the persisted FamilyProfile from browser localStorage
 * using a cached snapshot reference safe for React useSyncExternalStore.
 */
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

    const parsedJson: unknown = JSON.parse(raw);
    const validated = StoredFamilyProfileSchema.safeParse(parsedJson);
    if (!validated.success) {
      cachedParsedProfile = DEFAULT_FAMILY_PROFILE;
      return cachedParsedProfile;
    }

    const data = validated.data;
    cachedParsedProfile = {
      isConfigured: data.isConfigured ?? DEFAULT_FAMILY_PROFILE.isConfigured,
      locationPreset:
        data.locationPreset ?? DEFAULT_FAMILY_PROFILE.locationPreset,
      customCity: data.customCity ?? DEFAULT_FAMILY_PROFILE.customCity,
      totalMembers: data.totalMembers ?? DEFAULT_FAMILY_PROFILE.totalMembers,
      sensitiveGroups:
        data.sensitiveGroups ?? DEFAULT_FAMILY_PROFILE.sensitiveGroups,
      commuteMode: data.commuteMode ?? DEFAULT_FAMILY_PROFILE.commuteMode,
      dwellingType: data.dwellingType ?? DEFAULT_FAMILY_PROFILE.dwellingType,
      cookingFuel: data.cookingFuel ?? DEFAULT_FAMILY_PROFILE.cookingFuel,
      ownsAirPurifier:
        data.ownsAirPurifier ?? DEFAULT_FAMILY_PROFILE.ownsAirPurifier,
      hasCrossVentilation:
        data.hasCrossVentilation ?? DEFAULT_FAMILY_PROFILE.hasCrossVentilation,
      budgetPreference:
        data.budgetPreference ?? DEFAULT_FAMILY_PROFILE.budgetPreference,
      updatedAt: data.updatedAt,
    };
    return cachedParsedProfile;
  } catch {
    return DEFAULT_FAMILY_PROFILE;
  }
}

/**
 * Persists the FamilyProfile to browser localStorage and notifies active subscribers.
 */
export function saveFamilyProfile(profile: FamilyProfile): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(profile);
    window.localStorage.setItem(FAMILY_PROFILE_STORAGE_KEY, serialized);
    cachedRawProfile = serialized;
    cachedParsedProfile = profile;
    window.dispatchEvent(new Event(PROFILE_CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Subscribes to local and cross-tab FamilyProfile storage updates.
 */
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

/**
 * Returns the deterministic SSR snapshot for FamilyProfile hydration.
 */
export function getFamilyProfileServerSnapshot(): FamilyProfile {
  return DEFAULT_FAMILY_PROFILE;
}

/**
 * Resolves the active city string from a configured FamilyProfile, if any.
 */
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
 * Computes a personalized household alert badge and plain-English action bullets
 * combining live AQI telemetry with sensitive groups, commute mode, and home setup.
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
  const primaryGroup = activeGroups[0];
  if (pm25 > 120 && activeGroups.length > 0) {
    severityBadge = `High Priority · ${activeGroups.slice(0, 2).join(" & ")}`;
  } else if (pm25 > 60 && primaryGroup) {
    severityBadge = `Sensitive Watch · ${primaryGroup}`;
  } else if (!profile.isConfigured) {
    severityBadge = "Default Household Profile";
  }

  let headline = `${profile.totalMembers}-person home (${COMMUTE_MODE_LABELS[profile.commuteMode]}): `;
  if (pm25 > 250) {
    headline +=
      activeGroups.length > 0
        ? `Keep ${activeGroups.join(", ")} indoors today and run air filters if you have them.`
        : "Skip outdoor workouts and keep doors and windows shut tight.";
  } else if (pm25 > 120) {
    headline +=
      hasAsthma || hasKids
        ? `Keep children and asthma-sensitive family members indoors except during ${bestWindow.startHour}–${bestWindow.endHour}.`
        : "Keep outdoor errands short and filter your main bedroom.";
  } else if (pm25 > 60) {
    headline +=
      "Take it easy outdoors and wear an N95 mask on busy roads.";
  } else {
    headline +=
      "Air looks safe for regular routines—just avoid standing behind idling traffic.";
  }

  const bullets: string[] = [];

  if (
    profile.commuteMode === "two-wheeler" ||
    profile.commuteMode === "walk-cycle"
  ) {
    bullets.push(
      pm25 > 60
        ? `On your ${COMMUTE_MODE_LABELS[profile.commuteMode]} trip: wear a tight N95 mask and glasses so smog stays out of your lungs and eyes.`
        : `${COMMUTE_MODE_LABELS[profile.commuteMode]} is safe right now—just avoid idling behind buses at red lights.`
    );
  } else if (profile.commuteMode === "car") {
    bullets.push(
      pm25 > 60
        ? "In your car: keep windows up and press the cabin 'recirculate air' button so outside exhaust doesn't blow in."
        : "Use cabin air recirculation when stuck in slow traffic."
    );
  } else if (profile.commuteMode === "public-transit") {
    bullets.push(
      pm25 > 120
        ? "For your transit commute: wear a snug N95 mask on open platforms and while walking, and pick closed AC metro cars when you can."
        : "Keep an N95 mask handy for busy bus stops and station walks."
    );
  } else {
    bullets.push(
      `Working from home helps today: keep windows closed during morning and evening smog, and air out only ${bestWindow.startHour}–${bestWindow.endHour}.`
    );
  }

  if (profile.cookingFuel === "biomass") {
    bullets.push(
      "Cooking with wood or biomass fills closed rooms with smoke fast—turn on an exhaust fan or crack a kitchen window while cooking."
    );
  } else if (profile.cookingFuel === "lpg" && !profile.ownsAirPurifier) {
    bullets.push(
      `While cooking dinner or tadka on LPG, run your kitchen exhaust fan and open windows briefly at ${bestWindow.startHour}–${bestWindow.endHour}.`
    );
  }

  if (!profile.ownsAirPurifier && pm25 > 60) {
    if (profile.budgetPreference === "zero-cost-diy") {
      bullets.push(
        "Zero-cost home fix: do wet mopping instead of dry sweeping so dust doesn't fly back into the air, and place a rolled damp towel along the bottom gap of your main door."
      );
    } else if (profile.budgetPreference === "budget-friendly") {
      bullets.push(
        "Budget home fix: tape a MERV-13 or HEPA filter panel to a standard box fan to clean your main bedroom air overnight."
      );
    } else {
      bullets.push(
        "Bedroom setup: place a True HEPA H13 purifier in your main sleeping room and keep the door shut."
      );
    }
  } else if (profile.ownsAirPurifier) {
    bullets.push(
      pm25 > 120
        ? "Run your air purifier on High or Auto in the bedroom with the door shut so clean air stays trapped inside."
        : "Run your air purifier on Sleep or Medium mode overnight."
    );
  }

  if (hasSeniors || hasPregnant) {
    bullets.push(
      "Keep water handy and check in often on seniors and pregnant family members for coughing or shortness of breath."
    );
  }

  return {
    severityBadge,
    headline,
    bullets: bullets.slice(0, 3),
  };
}
