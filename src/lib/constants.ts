import type {
  AqiSeverity,
  AqiTierTheme,
  MythFactItem,
  PledgeCategory,
  ScenarioId,
} from "./types";

/**
 * Berkeley Earth PM2.5 inhalation equivalence:
 * ~22 µg/m³ of PM2.5 breathed over 24 hours ≈ 1 cigarette/day health burden.
 */
export const CIGARETTE_PM25_DIVISOR = 22;

/**
 * Typical winter closed-window apartment outdoor-to-indoor PM2.5 infiltration ratio (65%).
 */
export const DEFAULT_INDOOR_INFILTRATION_PERCENT = 65;

/** Minimum realistic indoor PM2.5 floor (µg/m³) even with active HEPA filtration. */
export const MIN_INDOOR_PM25_FLOOR = 4;

/** Upper AQI reference bound used to scale the visual indoor cleanliness gauge. */
export const INDOOR_GAUGE_MAX_AQI = 450;

/**
 * US EPA piecewise linear PM2.5 (µg/m³) -> AQI breakpoints:
 * [cLow, cHigh, iLow, iHigh].
 */
export const PM25_AQI_BREAKPOINTS: ReadonlyArray<
  readonly [number, number, number, number]
> = [
  [0, 12.0, 0, 50],
  [12.1, 35.4, 51, 100],
  [35.5, 55.4, 101, 150],
  [55.5, 150.4, 151, 200],
  [150.5, 250.4, 201, 300],
  [250.5, 350.4, 301, 400],
  [350.5, 500.4, 401, 500],
];

/**
 * WHO 2021 & India CPCB-aligned PM2.5 (µg/m³) thresholds for 5-tier severity classification.
 */
export const PM25_RISK_THRESHOLDS = {
  goodMax: 30, // CPCB Good upper bound (WHO 24h target is 15 µg/m³)
  moderateMax: 60, // CPCB Satisfactory upper bound
  poorMax: 120, // CPCB Moderate/Poor boundary
  veryPoorMax: 250, // CPCB Very Poor upper bound; >250 is Severe+
} as const;

/**
 * Composite AQI thresholds when PM2.5 is not provided directly.
 */
export const AQI_SEVERITY_THRESHOLDS = {
  goodMax: 50,
  moderateMax: 150,
  poorMax: 250,
  veryPoorMax: 400,
} as const;

/** Number of contiguous hours evaluated for the Best Time to Open Windows. */
export const VENTILATION_WINDOW_HOURS = 3;

/** Minimum PM2.5 floor (µg/m³) before flagging a Stay Indoors peak zone. */
export const LOCKDOWN_PM25_MIN_FLOOR = 45;

/** Daily Routine Clean Air Score constants (baseline 40 + up to 60 from committed swaps). */
export const ROUTINE_SCORE_BASELINE = 40;
export const ROUTINE_SCORE_SWAP_BONUS_MAX = 60;
export const MAX_EXPOSURE_REDUCTION_CAP_PERCENT = 90;

/**
 * Collective Impact Multiplier factors (per participating household adopting daily swaps):
 * - Based on urban passenger car tailpipe factors (~160 g CO₂/km; replacing ~25 km/day of solo/cold-start trips = 4.2 kg CO₂/day)
 * - Tailpipe PM2.5 avoided (~5.2 g/day via carpool pods, zero-idling, and trip batching)
 * - Equivalent solo vehicle trips removed (~0.65 cars per participating household)
 */
export const COLLECTIVE_MIN_HOUSEHOLDS = 10;
export const COLLECTIVE_MAX_HOUSEHOLDS = 5000;
export const DAILY_TAILPIPE_PM25_SAVED_GRAMS_PER_HOME = 5.2;
export const DAILY_CO2_SAVED_KG_PER_HOME = 4.2;
export const CARS_OFF_ROAD_PER_HOME_RATIO = 0.65;
export const COLLECTIVE_BENCHMARK_HOMES = [100, 2500, 5000] as const;
export const QUICK_HOUSEHOLD_PRESETS = [50, 250, 1000, 2500, 5000] as const;

/** Browser localStorage keys. */
export const FAMILY_PROFILE_STORAGE_KEY = "vayuguard-family-profile-v1";
export const COMMUNITY_PLEDGES_STORAGE_KEY = "vayuguard-community-pledges-v1";

/** Primary Gemini model + ordered fallback candidates for resilience. */
export const GEMINI_PRIMARY_MODEL = "gemini-2.5-flash";
export const GEMINI_MODEL_CANDIDATES = [
  GEMINI_PRIMARY_MODEL,
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
] as const;
export const GEMINI_PER_MODEL_TIMEOUT_MS = 12000;

/** Atmospheric Civic Tech 5-tier severity theme definitions. */
export const AQI_TIER_THEMES: Record<AqiSeverity, AqiTierTheme> = {
  good: {
    severity: "good",
    label: "Good",
    rangeLabel: "0–50",
    pm25RangeLabel: "0–30 µg/m³",
    accentHex: "#059669",
    accentTextHex: "#047857",
    headerTintRgba: "rgba(5, 150, 105, 0.045)",
    barClass: "bg-emerald-600",
    pillBgClass: "bg-emerald-50",
    pillTextClass: "text-emerald-900",
    pillBorderClass: "border-emerald-200",
    dotClass: "bg-emerald-500",
    advisoryHeadline:
      "The air is fresh and clear today—safe for outdoor play, walks, and open windows.",
    maskGuidance: "No mask needed for normal outdoor trips or exercise.",
    ventilationGuidance:
      "Keep windows open whenever you like for natural fresh air.",
  },
  moderate: {
    severity: "moderate",
    label: "Moderate",
    rangeLabel: "51–150",
    pm25RangeLabel: "31–60 µg/m³",
    accentHex: "#D97706",
    accentTextHex: "#92400E",
    headerTintRgba: "rgba(217, 119, 6, 0.055)",
    barClass: "bg-amber-500",
    pillBgClass: "bg-amber-50",
    pillTextClass: "text-amber-950",
    pillBorderClass: "border-amber-300",
    dotClass: "bg-amber-500",
    advisoryHeadline:
      "Light haze today—take it easy on heavy outdoor exercise if anyone has asthma or breathing trouble.",
    maskGuidance:
      "Keep an N95 mask in your bag if you commute along busy main roads.",
    ventilationGuidance:
      "Open windows in the afternoon when warm air helps clear out haze.",
  },
  poor: {
    severity: "poor",
    label: "Poor",
    rangeLabel: "151–250",
    pm25RangeLabel: "61–120 µg/m³",
    accentHex: "#EA580C",
    accentTextHex: "#C2410C",
    headerTintRgba: "rgba(234, 88, 12, 0.06)",
    barClass: "bg-orange-600",
    pillBgClass: "bg-orange-50",
    pillTextClass: "text-orange-950",
    pillBorderClass: "border-orange-300",
    dotClass: "bg-orange-500",
    advisoryHeadline:
      "Smog is building up outside—skip long outdoor runs and keep kids and elders out of heavy traffic smoke.",
    maskGuidance:
      "Wear a snug N95 or KN95 mask for commutes, scooter rides, and outdoor errands.",
    ventilationGuidance:
      "Keep windows shut in the morning and evening; only air out briefly in the afternoon.",
  },
  "very-poor": {
    severity: "very-poor",
    label: "Very Poor",
    rangeLabel: "251–400",
    pm25RangeLabel: "121–250 µg/m³",
    accentHex: "#E11D48",
    accentTextHex: "#BE123C",
    headerTintRgba: "rgba(225, 29, 72, 0.06)",
    barClass: "bg-rose-600",
    pillBgClass: "bg-rose-50",
    pillTextClass: "text-rose-950",
    pillBorderClass: "border-rose-300",
    dotClass: "bg-rose-600",
    advisoryHeadline:
      "Heavy smog emergency—skip outdoor workouts, keep windows shut, and protect children and seniors indoors.",
    maskGuidance:
      "Always wear a tight-fitting N95 mask outside; cloth or surgical masks will not stop fine smog.",
    ventilationGuidance:
      "Keep doors and windows shut tight; run an air purifier or DIY box-fan filter on high.",
  },
  "severe-plus": {
    severity: "severe-plus",
    label: "Severe+",
    rangeLabel: "401+",
    pm25RangeLabel: "251+ µg/m³",
    accentHex: "#5B184B",
    accentTextHex: "#4A103D",
    headerTintRgba: "rgba(91, 24, 75, 0.065)",
    barClass: "bg-[#5B184B]",
    pillBgClass: "bg-[#FBF3F9]",
    pillTextClass: "text-[#4A103D]",
    pillBorderClass: "border-[#D4A5C7]",
    dotClass: "bg-[#5B184B]",
    advisoryHeadline:
      "Extreme winter smog—cold air is trapping thick smoke near the ground. Stay indoors as much as possible.",
    maskGuidance:
      "Wear a snug N95 or N99 mask for every essential outdoor trip.",
    ventilationGuidance:
      "Seal door gaps with rolled damp towels, keep windows closed, and run filtration on max.",
  },
};

export const SCENARIO_OPTIONS: Array<{
  id: ScenarioId;
  label: string;
  badgeAqi?: number;
}> = [
  { id: "live", label: "Live Location" },
  {
    id: "delhi-winter-peak",
    label: "Delhi Winter Peak [AQI 448]",
    badgeAqi: 448,
  },
  {
    id: "lahore-ncr-emergency",
    label: "Lahore/NCR Smog Emergency [AQI 385]",
    badgeAqi: 385,
  },
  {
    id: "bengaluru-moderate",
    label: "Bengaluru Moderate [AQI 112]",
    badgeAqi: 112,
  },
];

export const PLEDGE_CATEGORIES: PledgeCategory[] = [
  "Mobility & Carpool",
  "Waste & Burning Watch",
  "Dust Suppression",
  "Air Monitoring",
  "School & Elder Care",
];

export const MYTH_VS_FACT_ITEMS: MythFactItem[] = [
  {
    myth: "Indoor houseplants (Snake Plant, Areca Palm) can purify a room during severe winter smog.",
    fact: "NASA's clean-air chamber tests used tightly sealed boxes with the equivalent of hundreds of plants per square meter. Real living rooms exchange air far too quickly for plants to remove meaningful PM2.5 — active HEPA or DIY Corsi-Rosenthal filtration is thousands of times more effective.",
  },
  {
    myth: "Cloth masks, scarves, or loose surgical masks protect against PM2.5 smog.",
    fact: "PM2.5 particles are ≤2.5 microns — ~30× smaller than a human hair — and pass straight through woven cotton and loose gaps around surgical masks. Only electrostatic N95, KN95, FFP2, or N99 respirators with a tight nose-bridge seal filter ≥95% of fine soot.",
  },
  {
    myth: "Burning incense (agarbatti), dhoop, or scented candles freshens stale winter indoor air.",
    fact: "Incense sticks and paraffin candles release heavy bursts of ultrafine PM2.5, polycyclic aromatic hydrocarbons, and VOCs, often spiking closed-room PM2.5 past 500 µg/m³ for hours.",
  },
  {
    myth: "Opening windows early in the morning brings in crisp, clean air.",
    fact: "During winter, cold air traps pollutants near ground level between 04:00 and 09:00 AM. Wait for afternoon sunshine (typically 13:00–16:00) for brief cross-ventilation.",
  },
];
