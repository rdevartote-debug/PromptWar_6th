export type AqiSeverity =
  | "good"
  | "moderate"
  | "poor"
  | "very-poor"
  | "severe-plus";

export type HealthRiskTierLabel =
  | "Good"
  | "Moderate"
  | "Poor"
  | "Very Poor"
  | "Severe+";

export type ScenarioId =
  | "live"
  | "delhi-winter-peak"
  | "lahore-ncr-emergency"
  | "bengaluru-moderate";

export type NavTabId =
  | "dashboard"
  | "routine"
  | "indoor-lab"
  | "community-shield";

export interface AqiTierTheme {
  severity: AqiSeverity;
  label: HealthRiskTierLabel;
  rangeLabel: string;
  pm25RangeLabel: string;
  accentHex: string;
  accentTextHex: string;
  headerTintRgba: string;
  barClass: string;
  pillBgClass: string;
  pillTextClass: string;
  pillBorderClass: string;
  dotClass: string;
  advisoryHeadline: string;
  maskGuidance: string;
  ventilationGuidance: string;
}

export interface PollutantBreakdown {
  pm25: number; // µg/m³
  pm10: number; // µg/m³
  no2: number; // µg/m³
  o3: number; // µg/m³
  co: number; // mg/m³
  so2: number; // µg/m³
}

export interface HourlyAqiPoint {
  hour: string;
  aqi: number;
  europeanAqi?: number;
  pm25: number;
  windKmh?: number;
}

export interface LockdownZone {
  startHour: string;
  endHour: string;
  peakPm25: number;
  reason: string;
}

export interface VentilationAnalysis {
  bestWindow: {
    startHour: string;
    endHour: string;
    avgPm25: number;
  };
  lockdownZones: LockdownZone[];
}

export interface WeatherContext {
  tempC: number;
  humidityPct: number;
  windKmh: number;
  inversionRisk: "Low" | "Moderate" | "High" | "Severe";
  visibilityKm: number;
}

export interface AirQualityScenario {
  id: ScenarioId;
  shortLabel: string;
  dropdownLabel: string;
  locationName: string;
  regionLabel: string;
  coordinates: { lat: number; lon: number };
  aqi: number;
  europeanAqi?: number;
  dominantPollutant: "PM2.5" | "PM10" | "NO2" | "O3";
  pollutants: PollutantBreakdown;
  weather: WeatherContext;
  hourlyTrend: HourlyAqiPoint[];
  ventilationAnalysis: VentilationAnalysis;
  civicAlert: string;
  schoolAdvisory: string;
  updatedAtLabel: string;
  source: "demo-preset" | "live-sensor" | "live-fallback";
}

export type SensitiveGroupId =
  | "children-under-10"
  | "seniors-65-plus"
  | "asthma-respiratory"
  | "pregnant-members";

export type CommuteMode =
  | "car"
  | "two-wheeler"
  | "public-transit"
  | "walk-cycle"
  | "work-from-home";

export type DwellingType = "apartment" | "independent-house";
export type CookingFuel = "lpg" | "induction" | "biomass";
export type BudgetPreference =
  | "zero-cost-diy"
  | "budget-friendly"
  | "full-tech-hepa";

export interface FamilyProfile {
  isConfigured: boolean;
  locationPreset: string;
  customCity: string;
  totalMembers: number;
  sensitiveGroups: SensitiveGroupId[];
  commuteMode: CommuteMode;
  dwellingType: DwellingType;
  cookingFuel: CookingFuel;
  ownsAirPurifier: boolean;
  hasCrossVentilation: boolean;
  budgetPreference: BudgetPreference;
  updatedAt?: string;
}

export interface TailoredFamilyAlert {
  severityBadge: string;
  headline: string;
  bullets: string[];
}

export interface CopilotMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  mode?: "gemini" | "offline-guidance";
  model?: string;
}

export type RoutineRiskLevel = "low" | "moderate" | "high" | "critical";

export interface RoutineTimeBlock {
  id: "early-morning" | "midday-commute" | "evening" | "night";
  periodLabel: string;
  timeRange: string;
  statusTag: string;
  riskLevel: RoutineRiskLevel;
  headline: string;
  actions: string[];
  directImpact?: {
    personalHealth: string;
    environmental: string;
  };
}

export interface MemberCareTip {
  id: string;
  memberGroup: string;
  rule: string;
  timing: string;
}

export interface LowEmissionSwap {
  id: string;
  category: string;
  currentHabit: string;
  sustainableAlternative: string;
  directImpactMetrics: {
    co2SavedKg: number;
    pm25AvoidedGrams: number;
    personalExposureReductionPercent: number;
  };
  whyItMatters: string;
}

export interface DailyRoutinePlan {
  executiveSummary: string;
  memberGuidance?: MemberCareTip[];
  timeBlocks: RoutineTimeBlock[];
  lowEmissionSwaps: LowEmissionSwap[];
  source: "gemini" | "demo-fallback";
  model?: string;
  generatedAt: string;
}

export interface DailyRoutineImpactSummary {
  totalCo2SavedKg: number;
  totalPm25AvoidedGrams: number;
  totalExposureReducedPercent: number;
  cleanAirScore: number;
  committedCount: number;
}

export type IaqRoom = "Living Room" | "Kitchen" | "Bedroom" | "Entryway";
export type IaqDifficulty = "Zero-Cost" | "Low-Cost DIY" | "Upgrade";

export interface IaqHack {
  id: string;
  room: IaqRoom;
  title: string;
  difficulty: IaqDifficulty;
  estimatedCost: string;
  stepByStep: string[];
  targetPollutant: string;
  indoorReductionPercent: number;
  impactExplanation: string;
  environmentalBenefit: string;
}

export interface IaqHacksResponse {
  summary: string;
  infiltrationBaselinePercent: number;
  hacks: IaqHack[];
  source: "gemini" | "demo-fallback";
  model?: string;
  generatedAt: string;
}

export interface IndoorSimulationResult {
  baselineIndoorPm25: number;
  baselineIndoorAqi: number;
  simulatedIndoorPm25: number;
  simulatedIndoorAqi: number;
  totalDropPercent: number;
  gaugeWidthPercent: number;
}

export interface MythFactItem {
  myth: string;
  fact: string;
}

export type PledgeCategory =
  | "Mobility & Carpool"
  | "Waste & Burning Watch"
  | "Dust Suppression"
  | "Air Monitoring"
  | "School & Elder Care";

export interface CommunityPledge {
  id: string;
  title: string;
  category: PledgeCategory;
  neighborhood: string;
  description: string;
  participants: number;
  joined: boolean;
  impactTag: string;
  personalHealthImpact?: string;
  environmentalImpact?: string;
  isCustom?: boolean;
}

export type BriefAudience =
  | "Combined Civic Notice"
  | "School & Parents"
  | "RWA & Neighborhood";

export interface CommunityBriefResponse {
  title: string;
  audience: BriefAudience;
  whatsappNotice: string;
  source: "gemini" | "demo-fallback";
  model?: string;
  generatedAt: string;
}

export interface CollectiveImpactChartPoint {
  tier: string;
  pm25KgWeek: number;
  co2TonsWeek: number;
  isSelected?: boolean;
}

export interface CollectiveImpactMetrics {
  households: number;
  weeklyTailpipePm25Kg: number;
  weeklyCo2Tons: number;
  equivalentCarsOffRoad: number;
  equivalentDieselBusesRemoved: number;
  winterTreesOffset: number;
  estimatedNeighborhoodPm25DropPercent: number;
  chartSeries: CollectiveImpactChartPoint[];
}

export interface WinterSmogSignal {
  id: string;
  label: string;
  value: string;
  detail: string;
  severity: "low" | "moderate" | "high" | "critical";
}

export interface WinterSmogDiagnostic {
  headline: string;
  signals: WinterSmogSignal[];
}
