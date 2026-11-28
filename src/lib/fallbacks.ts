import "server-only";

import type { z } from "zod";
import { getAqiTierTheme } from "./calculations";
import { BUDGET_LABELS, COMMUTE_MODE_LABELS, SENSITIVE_GROUP_OPTIONS } from "./profile";
import type {
  CommunityBriefResponse,
  DailyRoutinePlan,
  IaqHack,
  IaqHacksResponse,
  MemberCareTip,
} from "./types";
import type {
  CommunityBriefRequestSchema,
  IaqRequestSchema,
  RoutineRequestSchema,
} from "./schemas";

function buildMemberGuidance(
  input: z.infer<typeof RoutineRequestSchema>
): MemberCareTip[] {
  const { profile, airQuality } = input;
  const { bestWindow } = airQuality;
  const isSevere = airQuality.pm25 > 120;
  const tips: MemberCareTip[] = [];

  if (profile.sensitiveGroups.includes("children-under-10")) {
    tips.push({
      id: "member-kids",
      memberGroup: "Kids Under 10",
      timing: `Indoors until ${bestWindow.startHour}`,
      rule: isSevere
        ? "Skip outdoor recess and morning park play; wear a snug kid-sized N95 mask on school runs."
        : `Keep outdoor play brief before ${bestWindow.startHour} and hydrate well after school.`,
    });
  }
  if (profile.sensitiveGroups.includes("seniors-65-plus")) {
    tips.push({
      id: "member-seniors",
      memberGroup: "Seniors 65+",
      timing: `Walk only ${bestWindow.startHour}–${bestWindow.endHour}`,
      rule: isSevere
        ? "Move morning walks indoors today; keep bedroom doors closed and check breathing comfort."
        : `Shift outdoor walks to ${bestWindow.startHour}–${bestWindow.endHour} when afternoon sun lifts haze.`,
    });
  }
  if (profile.sensitiveGroups.includes("asthma-respiratory")) {
    tips.push({
      id: "member-asthma",
      memberGroup: "Asthma / Respiratory",
      timing: "24h Bedside & Bag",
      rule: "Keep rescue inhalers in school/work bags and run bedroom filtration before sleep.",
    });
  }
  if (profile.sensitiveGroups.includes("pregnant-members")) {
    tips.push({
      id: "member-pregnant",
      memberGroup: "Pregnant Members",
      timing: "Peak Smog Lockout",
      rule: "Avoid roadside errands during morning/evening rush and use exhaust fans while cooking.",
    });
  }

  tips.push({
    id: "member-commuters",
    memberGroup: `Commuters (${COMMUTE_MODE_LABELS[profile.commuteMode]})`,
    timing: "Morning & Evening Rush",
    rule:
      profile.commuteMode === "car"
        ? "Keep car windows shut with cabin air on Recirculate and combine errands to avoid cold starts."
        : profile.commuteMode === "work-from-home"
          ? `Seal front/balcony doors during rush hours and air out briefly at ${bestWindow.startHour}–${bestWindow.endHour}.`
          : "Wear a tight N95 mask on open roads/platforms and shift flexible trips to midday.",
  });

  return tips.slice(0, 5);
}

function buildRoutineSwaps(
  profile: z.infer<typeof RoutineRequestSchema>["profile"]
): DailyRoutinePlan["lowEmissionSwaps"] {
  const cookingSwap =
    profile.cookingFuel === "biomass"
      ? {
          id: "swap-cooking",
          category: "Cleaner Cooking",
          currentHabit: "Cooking dinner indoors on wood or biomass",
          sustainableAlternative:
            "Boil water and cook quick meals on an electric kettle, induction, or vented LPG",
          directImpactMetrics: {
            co2SavedKg: 2.8,
            pm25AvoidedGrams: 18.4,
            personalExposureReductionPercent: 34,
          },
          whyItMatters:
            "Wood and biomass smoke fills closed winter rooms fast. Switching to electric or vented cooking keeps thick soot out of your family's lungs.",
        }
      : {
          id: "swap-cooking",
          category: "Kitchen Smoke Control",
          currentHabit:
            "Frying or making tadka on LPG with the kitchen closed and fan off",
          sustainableAlternative:
            "Turn on the exhaust fan, cover pans with a lid, or use a pressure cooker while cooking dinner",
          directImpactMetrics: {
            co2SavedKg: 0.9,
            pm25AvoidedGrams: 3.6,
            personalExposureReductionPercent: 18,
          },
          whyItMatters:
            "Gas flames and hot oil release fumes and tiny grease droplets. When outside windows are shut, an exhaust fan stops that smoke from spreading to bedrooms.",
        };

  const commuteSwap =
    profile.commuteMode === "car"
      ? {
          id: "swap-commute",
          category: "Smarter Trips",
          currentHabit: "Taking separate short solo car rides under 5 km",
          sustainableAlternative:
            "Share a 7:30 AM school carpool or combine all errands into one afternoon trip",
          directImpactMetrics: {
            co2SavedKg: 3.2,
            pm25AvoidedGrams: 4.8,
            personalExposureReductionPercent: 22,
          },
          whyItMatters:
            "Cold car engines produce the dirtiest exhaust in the first 3 minutes. Combining trips cuts thick street smoke right where kids walk.",
        }
      : {
          id: "swap-commute",
          category: "Safer Timing",
          currentHabit: "Running errands or riding along busy roads at 8:00 AM",
          sustainableAlternative:
            "Move flexible errands to midday (12:30–16:00) or take enclosed metro transit",
          directImpactMetrics: {
            co2SavedKg: 1.6,
            pm25AvoidedGrams: 2.9,
            personalExposureReductionPercent: 28,
          },
          whyItMatters:
            "Cold morning air holds traffic smoke right at breathing height. Waiting until afternoon sunshine lifts the haze cuts the smoke you breathe nearly in half.",
        };

  const energySwap = {
    id: "swap-dust-energy",
    category: "Dust-Free Cleaning & Errands",
    currentHabit: "Sweeping with a dry broom and ordering separate afternoon deliveries",
    sustainableAlternative:
      "Do wet mopping instead of dry sweeping, and combine evening groceries into one order",
    directImpactMetrics: {
      co2SavedKg: 1.1,
      pm25AvoidedGrams: 2.4,
      personalExposureReductionPercent: 14,
    },
    whyItMatters:
      "Dry brooms kick settled smog dust right back into the air you breathe, while combining errands means fewer delivery scooters idling on your street.",
  };

  return [commuteSwap, cookingSwap, energySwap];
}

/**
 * Builds a fully deterministic DailyRoutinePlan fallback when Gemini is
 * unavailable, tailored to the household profile and current air quality.
 */
export function buildRoutineFallback(
  input: z.infer<typeof RoutineRequestSchema>
): DailyRoutinePlan {
  const { profile, airQuality } = input;
  const tier = getAqiTierTheme(airQuality.aqi, airQuality.pm25);
  const { bestWindow, lockdownZones } = airQuality;
  const morningZone = lockdownZones[0];
  const isSevere = airQuality.pm25 > 120;
  const isModerateOrWorse = airQuality.pm25 > 60;

  const sensitiveNames = SENSITIVE_GROUP_OPTIONS.filter((g) =>
    profile.sensitiveGroups.includes(g.id)
  ).map((g) => g.shortLabel);
  const sensitiveLabel =
    sensitiveNames.length > 0
      ? sensitiveNames.join(", ")
      : `${profile.totalMembers}-member household`;
  const commuteText = COMMUTE_MODE_LABELS[profile.commuteMode];

  const executiveSummary = isSevere
    ? `${airQuality.locationName} has heavy winter smog today (AQI ${airQuality.aqi}) because cold, still air is trapping smoke close to street level for ${sensitiveLabel}. Keep doors and windows shut until ${bestWindow.startHour}–${bestWindow.endHour}, and wear a tight N95 mask on any ${commuteText} trip.`
    : `${airQuality.locationName} has ${tier.label.toLowerCase()} haze today (AQI ${airQuality.aqi}) with ${airQuality.windKmh} km/h winds. Protect ${sensitiveLabel} during the busy morning rush and open windows only during ${bestWindow.startHour}–${bestWindow.endHour}.`;

  const commuteAction =
    profile.commuteMode === "car"
      ? "Keep car windows rolled up and turn on the cabin 'recirculate air' button so traffic smoke stays out."
      : profile.commuteMode === "two-wheeler" || profile.commuteMode === "walk-cycle"
        ? "Wear a snug N95 mask and glasses on your ride, and stop a little back from bus exhaust pipes at red lights."
        : profile.commuteMode === "public-transit"
          ? "Wear a tight N95 mask on open platforms and walks, and pick closed AC metro cars when you can."
          : "Keep front and balcony doors shut during morning rush hour and save errands for midday.";

  return {
    executiveSummary,
    memberGuidance: buildMemberGuidance(input),
    timeBlocks: [
      {
        id: "early-morning",
        periodLabel: "Early Morning",
        timeRange: morningZone
          ? `${morningZone.startHour} – ${morningZone.endHour}`
          : "05:30 – 09:00",
        statusTag: isSevere ? "Keep Windows Sealed" : "Skip Morning Walks",
        riskLevel: isSevere ? "critical" : isModerateOrWorse ? "high" : "moderate",
        headline: isSevere
          ? "Cold morning air traps thick smog low—keep kids and elders indoors"
          : "Morning rush and cool air make street smoke heavier",
        actions: [
          `Skip morning park walks; before the 7:30 AM school run, keep ${sensitiveLabel} indoors until it's time to leave.`,
          profile.ownsAirPurifier
            ? "Run your bedroom air purifier on High and keep exterior doors closed."
            : "Place a rolled damp towel along the bottom gap of your main door and do wet mopping instead of dry sweeping.",
        ],
        directImpact: {
          personalHealth:
            "Avoids breathing peak morning smog trapped near street level (~30% less morning exposure).",
          environmental:
            "Skipping early solo car warm-ups avoids dirty cold-start tailpipe smoke.",
        },
      },
      {
        id: "midday-commute",
        periodLabel: "Midday / Commute",
        timeRange: `${bestWindow.startHour} – ${bestWindow.endHour}`,
        statusTag: isSevere ? "Short 30-Min Window" : "Best Time to Open Windows",
        riskLevel: airQuality.pm25 > 180 ? "high" : "moderate",
        headline: `Afternoon warmth lifts the haze (lowest smog around ${bestWindow.avgPm25} µg/m³)`,
        actions: [
          profile.hasCrossVentilation
            ? `Open opposite windows for 20–30 minutes between ${bestWindow.startHour} and ${bestWindow.endHour} to let fresh air through, then shut them.`
            : "Run kitchen or bathroom exhaust fans briefly at midday to clear out stuffy indoor air.",
          commuteAction,
        ],
        directImpact: {
          personalHealth:
            "Refreshes indoor oxygen when outside haze is at its lowest point of the day.",
          environmental:
            "Using natural cross-breeze or shared midday errands cuts energy and vehicle emissions.",
        },
      },
      {
        id: "evening",
        periodLabel: "Evening",
        timeRange: "17:30 – 21:00",
        statusTag: isModerateOrWorse ? "N95 Mandatory" : "Watch Evening Haze",
        riskLevel: isSevere ? "critical" : isModerateOrWorse ? "high" : "moderate",
        headline: "Cool air returns after sunset and traps evening traffic smoke",
        actions: [
          "Shut all windows by 5:30 PM before cold night air settles back down.",
          `While cooking dinner or tadka on ${profile.cookingFuel.toUpperCase()}, switch on the exhaust fan and keep pot lids on.`,
        ],
        directImpact: {
          personalHealth:
            "Keeps evening traffic smog and dinner cooking fumes from filling bedrooms.",
          environmental:
            "Cooking with pot lids cuts fuel use (~15%) and reduces indoor gas/wood smoke.",
        },
      },
      {
        id: "night",
        periodLabel: "Night",
        timeRange: "21:30 – 05:30",
        statusTag: profile.ownsAirPurifier ? "HEPA Sleep Mode" : "Bedroom Airlock",
        riskLevel: isSevere ? "critical" : "moderate",
        headline: `Protect your family's 8-hour sleep (${BUDGET_LABELS[profile.budgetPreference]})`,
        actions: [
          profile.ownsAirPurifier
            ? "Keep bedroom doors closed and run your air purifier all night on Medium or Sleep mode."
            : "Close bedroom doors, keep ceiling fans on low so settled dust doesn't stir up, and drink plenty of water.",
          "Keep asthma inhalers by the bedside and check on kids and seniors before turning in.",
        ],
        directImpact: {
          personalHealth:
            "Protects lungs for 8 straight hours when stagnant cold air holds outside smog highest.",
          environmental:
            "Running purifiers in one shared closed bedroom uses less electricity than cooling/filtering a whole home.",
        },
      },
    ],
    lowEmissionSwaps: buildRoutineSwaps(profile),
    source: "demo-fallback",
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Builds a fully deterministic IaqHacksResponse fallback tailored to the
 * household's home setup, budget, and outdoor smog conditions.
 */
export function buildIaqFallback(
  input: z.infer<typeof IaqRequestSchema>
): IaqHacksResponse {
  const { profile, airQuality } = input;

  const hacks: IaqHack[] = [
    {
      id: "hack-living-seal",
      room: "Living Room",
      title: "Block Door & Window Gaps with Rolled Damp Towels",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Roll up a damp cotton towel and press it firmly along the bottom gap of your balcony and main doors.",
        "Pull heavy curtains shut over single-pane windows before sunset to block chilly drafts.",
      ],
      targetPollutant: "Outside Smog Leaking In",
      indoorReductionPercent: 18,
      impactExplanation:
        "Stops outdoor smog from sneaking under door and window cracks (~18% cleaner room air).",
      environmentalBenefit:
        "Keeps indoor heat inside too, cutting winter room-heater electricity or fuel use.",
    },
    profile.ownsAirPurifier
      ? {
          id: "hack-living-hepa",
          room: "Living Room",
          title: "Clean Purifier Mesh & Run It with Doors Shut",
          difficulty: "Zero-Cost",
          estimatedCost: "₹0 / $0",
          stepByStep: [
            "Wipe or vacuum the outer mesh screen once a week so clogged dust doesn't slow down airflow.",
            "Pull the purifier 1 foot away from the wall, shut the living room door, and run it on Medium or High.",
          ],
          targetPollutant: "Fine Smoke & Dust (PM2.5)",
          indoorReductionPercent: 45,
          impactExplanation:
            "Keeps air flowing fast through the filter so it traps up to ~45% of fine smoke particles inside your closed room.",
          environmentalBenefit:
            "Clean pre-filters stop the fan motor from straining, cutting electricity draw and extending HEPA cartridge life.",
        }
      : {
          id: "hack-living-corsi",
          room: "Living Room",
          title: "Make a Low-Cost Box-Fan Air Cleaner",
          difficulty: "Low-Cost DIY",
          estimatedCost: "Under ₹1,500",
          stepByStep: [
            "Tape a standard square box fan (pointing up) onto 4 replacement MERV-13 or HEPA filter panels shaped like a cube.",
            "Seal every cardboard and edge gap with wide tape so all room air gets pulled right through the filters.",
            "Run it on medium speed in the evening with living room doors closed.",
          ],
          targetPollutant: "Fine Smoke & Soot (PM2.5)",
          indoorReductionPercent: 48,
          impactExplanation:
            "Pushes room air through real filter paper just like expensive purifiers, cutting indoor smoke by ~48% on a tight budget.",
          environmentalBenefit:
            "Uses an ordinary box fan and less plastic/shipping waste than buying multiple imported appliances.",
        },
    {
      id: "hack-kitchen-exhaust",
      room: "Kitchen",
      title:
        profile.cookingFuel === "biomass"
          ? "Use Exhaust Fan & Electric Kettle While Cooking"
          : "Run Exhaust Fan & Cover Pots While Cooking Dinner/Tadka",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Turn on your kitchen chimney or exhaust fan 5 minutes before lighting the stove, and leave it on 15 minutes after.",
        "Put a tight lid on boiling or simmering pots, and use a pressure cooker instead of open frying when possible.",
      ],
      targetPollutant: "Cooking Fumes (NO₂) & Oil Smoke",
      indoorReductionPercent: 22,
      impactExplanation:
        "Pulls gas fumes and frying smoke straight outside before they drift into your living room and bedrooms (~22% drop).",
      environmentalBenefit:
        "Covered pots and pressure cooking cook faster and cut LPG/biomass gas burned by ~15–20%.",
    },
    {
      id: "hack-kitchen-induction",
      room: "Kitchen",
      title: "Boil Water & Simmer Dal on Electric Kettle or Induction",
      difficulty: "Upgrade",
      estimatedCost: "₹2,000–₹3,500",
      stepByStep: [
        "Use an electric kettle for morning chai/water and an induction cooktop for slow simmering instead of an open flame.",
        "Keep the kitchen door shut while cooking dinner so fumes stay contained.",
      ],
      targetPollutant: "Gas Fumes (NO₂) & Smoke",
      indoorReductionPercent: 16,
      impactExplanation:
        "Removes open-flame fumes that get trapped indoors when winter windows are shut (~16% cleaner home air).",
      environmentalBenefit:
        "Eliminates direct combustion of fossil LPG or wood fuel indoors, lowering household CO₂ and soot.",
    },
    {
      id: "hack-bedroom-mop",
      room: "Bedroom",
      title: "Do Wet Mopping Instead of Dry Sweeping",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Swap dry brooms and feather dusters for a damp mop every morning so dust doesn't fly back into the air.",
        "Wipe window sills, bedframes, and fan blades with a wet cloth twice a week.",
      ],
      targetPollutant: "Settled Floor Dust (PM10/PM2.5)",
      indoorReductionPercent: 15,
      impactExplanation:
        "Dry brooms kick toxic smog dust right back up to where kids and elders breathe; wet mopping traps it cleanly (~15% drop).",
      environmentalBenefit:
        "Requires zero electricity or disposable filter cartridges while removing settled street soot permanently.",
    },
    {
      id: "hack-bedroom-hepa",
      room: "Bedroom",
      title: "Turn One Bedroom into a Clean-Air Sleep Room",
      difficulty: profile.ownsAirPurifier ? "Zero-Cost" : "Upgrade",
      estimatedCost: profile.ownsAirPurifier ? "₹0 / $0" : "₹6,500–₹11,000",
      stepByStep: [
        "Set your purifier near the bed (not hidden behind curtains) and shut the bedroom door by 6:00 PM.",
        "Stick cheap foam tape along the bedroom door frame so clean air stays inside all night.",
      ],
      targetPollutant: "Nighttime Smog (PM2.5)",
      indoorReductionPercent: 42,
      impactExplanation:
        "Gives kids and seniors 8 hours of much cleaner air while cold night air traps heavy smog outside (~42% cleaner).",
      environmentalBenefit:
        "Filtering one closed sleeping room uses ~60% less energy than running multiple units across an open flat.",
    },
    {
      id: "hack-entryway-airlock",
      room: "Entryway",
      title: "Leave Shoes & Winter Coats at the Front Door",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Keep a damp doormat by the entrance and take off outdoor shoes right at the door.",
        "Hang outdoor jackets and scarves on a hook in the hallway instead of tossing them on bedroom beds.",
      ],
      targetPollutant: "Street Dust & Soot Tracked Indoors",
      indoorReductionPercent: 10,
      impactExplanation:
        "Stops street soot and heavy road dust clinging to shoe soles and wool coats from spreading onto carpets and pillows (~10% drop).",
      environmentalBenefit:
        "Cuts repeated vacuuming, laundry water, and indoor detergent use by keeping heavy street grime at the door.",
    },
    {
      id: "hack-entryway-weatherstrip",
      room: "Entryway",
      title: "Stick a Rubber Sweep & Foam Strip on the Main Door",
      difficulty: "Low-Cost DIY",
      estimatedCost: "Under ₹450",
      stepByStep: [
        "Wipe the bottom of your main front door and press on a peel-and-stick rubber door sweep.",
        "Run cheap self-adhesive foam tape along the top and side frame where daylight peeks through.",
      ],
      targetPollutant: "Hallway & Stairwell Smog Drafts",
      indoorReductionPercent: 14,
      impactExplanation:
        "Blocks smoky stairwell drafts from blowing straight into your apartment all day and night (~14% cleaner indoor air).",
      environmentalBenefit:
        "Sealing drafts keeps rooms warmer naturally, reducing winter space-heater electricity demand.",
    },
  ];

  return {
    summary: `Tailored for ${airQuality.locationName} (PM2.5 ${airQuality.pm25} µg/m³) and your ${BUDGET_LABELS[profile.budgetPreference]} home (${profile.ownsAirPurifier ? "air purifier owned" : "no purifier yet"}, ${profile.cookingFuel.toUpperCase()} stove).`,
    infiltrationBaselinePercent: 65,
    hacks,
    source: "demo-fallback",
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Builds a fully deterministic CommunityBriefResponse fallback when Gemini
 * is unavailable, based on live AQI and participating household count.
 */
export function buildCommunityBriefFallback(
  input: z.infer<typeof CommunityBriefRequestSchema>
): CommunityBriefResponse {
  const { airQuality, participatingHouseholds, audience, activePledges } = input;
  const tier = getAqiTierTheme(airQuality.aqi, airQuality.pm25);
  const isSevere = airQuality.pm25 > 120;
  const co2Tons = ((participatingHouseholds * 4.2 * 7) / 1000).toFixed(1);
  const carsOffRoad = Math.round(participatingHouseholds * 0.65);

  const pledgeLine =
    activePledges && activePledges.length > 0
      ? `Active drives: ${activePledges.slice(0, 3).join(", ")}.`
      : "Active drives: School-Run Carpool Pods & Zero Waste-Burning Watch.";

  const whatsappNotice = [
    `*VAYUGUARD NEIGHBORHOOD AIR UPDATE — ${airQuality.locationName.toUpperCase()}*`,
    `Today's Air: *AQI ${airQuality.aqi} (${tier.label})* | Cold air is holding smoke near the ground today.`,
    ``,
    `*1. School Drop-Off & Playtime Rules:*`,
    isSevere
      ? `• Please keep kids indoors for recess and sports today; keep asthma inhalers in school bags.`
      : `• Keep heavy outdoor play short before ${airQuality.bestWindow.startHour}.`,
    `• ${tier.maskGuidance}`,
    `• Best time to open classroom or home windows briefly: *${airQuality.bestWindow.startHour}–${airQuality.bestWindow.endHour}*.`,
    ``,
    `*2. Morning School-Run & Carpool Tips:*`,
    `• Share a ride for the 7:30 AM school run and switch off car/scooter engines while waiting at the gate so smoke doesn't build up.`,
    `• In cars, keep windows up and press the cabin 'recirculate air' button.`,
    ``,
    `*3. What We Can Do Together (${participatingHouseholds.toLocaleString()} Homes):*`,
    `• Zero burning of dry leaves, trash, or bonfires—please alert society guards if you see smoke.`,
    `• Sprinkle driveways with water and do wet mopping instead of dry sweeping so dust stays down.`,
    `• ${pledgeLine}`,
    `• Together, ${participatingHouseholds.toLocaleString()} homes cut *~${co2Tons} tons of CO₂ a week* (like taking *${carsOffRoad.toLocaleString()} cars* off local streets every day).`,
  ].join("\n");

  return {
    title: `${audience}: ${airQuality.locationName} Clean-Air Action Notice (AQI ${airQuality.aqi})`,
    audience,
    whatsappNotice,
    source: "demo-fallback",
    generatedAt: new Date().toISOString(),
  };
}
