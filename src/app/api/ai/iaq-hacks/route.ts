import { NextResponse } from "next/server";
import { z } from "zod";
import { getAqiTierTheme } from "@/lib/aqi";
import { generateWithModelFallback, isGeminiConfigured } from "@/lib/gemini";
import { BUDGET_LABELS } from "@/lib/profile";
import type { IaqHack, IaqHacksResponse } from "@/lib/types";

const IaqRequestSchema = z.object({
  profile: z.object({
    ownsAirPurifier: z.boolean(),
    cookingFuel: z.enum(["lpg", "induction", "biomass"]),
    dwellingType: z.enum(["apartment", "independent-house"]),
    hasCrossVentilation: z.boolean(),
    budgetPreference: z.enum([
      "zero-cost-diy",
      "budget-friendly",
      "full-tech-hepa",
    ]),
    totalMembers: z.number().int().min(1).max(20).optional(),
    sensitiveGroups: z.array(z.string()).optional(),
  }),
  airQuality: z.object({
    locationName: z.string(),
    aqi: z.number(),
    pm25: z.number(),
    pm10: z.number(),
    windKmh: z.number().optional(),
    inversionRisk: z.string().optional(),
  }),
});

const HackSchema = z.object({
  id: z.string().min(1),
  room: z.enum(["Living Room", "Kitchen", "Bedroom", "Entryway"]),
  title: z.string().min(4).max(120),
  difficulty: z.enum(["Zero-Cost", "Low-Cost DIY", "Upgrade"]),
  estimatedCost: z.string().min(1).max(40),
  stepByStep: z.array(z.string().min(6).max(220)).min(2).max(4),
  targetPollutant: z.string().min(2).max(60),
  indoorReductionPercent: z.number().min(4).max(60),
  impactExplanation: z.string().min(12).max(320),
});

const GeminiIaqPayloadSchema = z.object({
  summary: z.string().min(15).max(360),
  hacks: z.array(HackSchema).min(6).max(12),
});

function buildDeterministicIaqFallback(
  input: z.infer<typeof IaqRequestSchema>
): IaqHacksResponse {
  const { profile, airQuality } = input;
  const tier = getAqiTierTheme(airQuality.aqi, airQuality.pm25);

  const hacks: IaqHack[] = [
    {
      id: "hack-living-seal",
      room: "Living Room",
      title: "Seal Window & Balcony Draft Gaps",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Roll damp cotton towels tightly against bottom balcony door gaps and loose window tracks.",
        "Draw heavy curtains across single-pane glass before sunset to create a stagnant air buffer.",
      ],
      targetPollutant: "Outdoor PM2.5 Infiltration",
      indoorReductionPercent: 18,
      impactExplanation:
        "Reduces pressure-driven PM2.5 infiltration through window cracks by ~18%, preventing indoor AQI from tracking outdoor inversion spikes.",
    },
    profile.ownsAirPurifier
      ? {
          id: "hack-living-hepa",
          room: "Living Room",
          title: "Pre-Filter Vacuuming & Continuous HEPA Zone",
          difficulty: "Zero-Cost",
          estimatedCost: "₹0 / $0",
          stepByStep: [
            "Vacuum or wipe the outer mesh pre-filter weekly so dust cakes do not choke airflow.",
            "Place the purifier 30 cm away from walls and run it continuously on Medium-High with doors shut.",
          ],
          targetPollutant: "PM2.5 & Fine Aerosols",
          indoorReductionPercent: 45,
          impactExplanation:
            "Restores peak CADR airflow to strip up to ~45% of suspended PM2.5 particulates in a closed living room.",
        }
      : {
          id: "hack-living-corsi",
          room: "Living Room",
          title: "DIY Corsi-Rosenthal Box Fan Filter",
          difficulty: "Low-Cost DIY",
          estimatedCost: "Under ₹1,500",
          stepByStep: [
            "Tape a 20-inch square box fan (exhaust side facing up) onto a cube of 4 MERV-13 / HEPA replacement panels.",
            "Seal all cardboard and filter seams with wide duct tape so air is forced strictly through the media.",
            "Run on medium speed continuously inside the closed living room.",
          ],
          targetPollutant: "PM2.5 & Ultrafine Soot",
          indoorReductionPercent: 48,
          impactExplanation:
            "Delivers high-volume CADR comparable to commercial purifiers, dropping closed-room PM2.5 by ~48% at a fraction of retail cost.",
        },
    {
      id: "hack-kitchen-exhaust",
      room: "Kitchen",
      title:
        profile.cookingFuel === "biomass"
          ? "Exhaust-Assisted Cooking & Clean Kettle Shift"
          : "Exhaust Fan + Lid Cooking Protocol",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Switch on the kitchen chimney or exhaust fan 5 minutes before lighting the burner and keep it on 15 minutes after.",
        "Cover pots with tight lids and favor pressure-cooking over open high-flame frying.",
      ],
      targetPollutant: "NO₂ & Cooking PM2.5",
      indoorReductionPercent: 22,
      impactExplanation:
        "Captures nitrogen dioxide (NO₂) and aerosolized cooking oil droplets at the source, cutting indoor kitchen PM2.5 spikes by ~22%.",
    },
    {
      id: "hack-kitchen-induction",
      room: "Kitchen",
      title: "Shift Tea, Boiling & Simmering to Electric Induction",
      difficulty: "Upgrade",
      estimatedCost: "₹2,000–₹3,500",
      stepByStep: [
        "Offload water boiling, milk warming, and slow simmering from open LPG/biomass flames to an electric kettle or induction plate.",
        "Keep the kitchen door shut while cooking to isolate combustion gases from bedrooms.",
      ],
      targetPollutant: "NO₂, CO & Ultrafine Particles",
      indoorReductionPercent: 16,
      impactExplanation:
        "Eliminates indoor open-flame NO₂ and carbon monoxide emissions during sealed winter lockdown hours (~16% lower indoor burden).",
    },
    {
      id: "hack-bedroom-mop",
      room: "Bedroom",
      title: "Wet-Mop Floors & Damp Microfiber Dusting",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Replace dry brooms and feather dusters completely with a damp microfiber mop every morning.",
        "Wipe bedframes, window sills, and ceiling fan blades with a moist cloth twice a week.",
      ],
      targetPollutant: "Indoor Dust Resuspension (PM10/PM2.5)",
      indoorReductionPercent: 15,
      impactExplanation:
        "Stops dry sweeping from kicking settled toxic dust back into sleeping breathing zones, lowering indoor particulate load by ~15%.",
    },
    {
      id: "hack-bedroom-hepa",
      room: "Bedroom",
      title: "Single-Room Clean-Air Sleep Sanctuary",
      difficulty: profile.ownsAirPurifier ? "Zero-Cost" : "Upgrade",
      estimatedCost: profile.ownsAirPurifier ? "₹0 / $0" : "₹6,500–₹11,000",
      stepByStep: [
        "Place a True HEPA H13 unit near the bed (not behind curtains) and close the bedroom door by 18:00.",
        "Insert foam weatherstripping along the bedroom door frame to hold clean air pressure overnight.",
      ],
      targetPollutant: "Nocturnal PM2.5",
      indoorReductionPercent: 42,
      impactExplanation:
        "Creates an isolated 8-hour low-PM2.5 recovery sanctuary during peak nocturnal inversion (~42% indoor AQI reduction).",
    },
    {
      id: "hack-entryway-airlock",
      room: "Entryway",
      title: "Shoes-Off Mat & Coat Shake-Out Zone",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0 / $0",
      stepByStep: [
        "Keep outdoor shoes on a washable dampened coir mat outside or right inside the main door.",
        "Hang outdoor winter jackets in the entryway vestibule instead of bringing them into bedrooms.",
      ],
      targetPollutant: "Tracked Road Dust & Heavy Metals",
      indoorReductionPercent: 10,
      impactExplanation:
        "Prevents road-corridor PM10, tire wear particles, and soot tracked on soles and wool coats from entering living spaces (~10% drop).",
    },
    {
      id: "hack-entryway-weatherstrip",
      room: "Entryway",
      title: "Adhesive Door-Sweep & Foam Weatherstripping",
      difficulty: "Low-Cost DIY",
      estimatedCost: "Under ₹450",
      stepByStep: [
        "Clean the bottom edge of the main entry door and stick on a silicone/rubber door sweep.",
        "Apply self-adhesive EPDM foam tape along the top and latch-side door jamb.",
      ],
      targetPollutant: "Stairwell & Corridor Smog Drafts",
      indoorReductionPercent: 14,
      impactExplanation:
        "Blocks corridor stack-effect drafts that continuously pull unfiltered stairwell smog into apartments (~14% infiltration drop).",
    },
  ];

  return {
    summary: `Calibrated for ${airQuality.locationName} (${tier.label} · PM2.5 ${airQuality.pm25} µg/m³) and your ${BUDGET_LABELS[profile.budgetPreference]} setup (${profile.ownsAirPurifier ? "HEPA purifier owned" : "no purifier owned"}, ${profile.cookingFuel.toUpperCase()} cooking).`,
    infiltrationBaselinePercent: 65,
    hacks,
    source: "demo-fallback",
    generatedAt: new Date().toISOString(),
  };
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = IaqRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid IAQ hacks payload", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const input = parsed.data;
  try {
    const fallback = buildDeterministicIaqFallback(input);

    if (!isGeminiConfigured()) {
      return NextResponse.json(fallback);
    }

    const { profile, airQuality } = input;
    const systemInstruction = [
      "You are VayuGuard AI's building science & indoor air quality engineer.",
      "Return ONLY valid raw JSON matching the exact schema — no markdown fences, no prose outside JSON.",
      "Every hack must be practical, scientifically accurate, and never recommend ineffective myths like houseplants for severe smog.",
    ].join(" ");

    const prompt = `Generate 8 tailored indoor air quality (IAQ) hacks (2 per room across "Living Room", "Kitchen", "Bedroom", "Entryway") as strict JSON.

HOME ENVIRONMENT:
- Owns Air Purifier: ${profile.ownsAirPurifier}
- Cooking Fuel: ${profile.cookingFuel}
- Dwelling Type: ${profile.dwellingType}
- Cross-Ventilation Access: ${profile.hasCrossVentilation}
- Budget Preference: ${BUDGET_LABELS[profile.budgetPreference]}

OUTDOOR AIR QUALITY:
- Location: ${airQuality.locationName}
- AQI: ${airQuality.aqi}, PM2.5: ${airQuality.pm25} µg/m³, PM10: ${airQuality.pm10} µg/m³

REQUIREMENTS:
- Include a mix of "Zero-Cost", "Low-Cost DIY", and "Upgrade" hacks.
- ${!profile.ownsAirPurifier ? "MUST include clear DIY Corsi-Rosenthal box filter instructions (box fan + MERV-13/HEPA panels + tape) since the user does not own a commercial purifier." : "Include purifier placement & pre-filter maintenance optimization."}
- Include wet-mopping instead of dry sweeping, exhaust fan + lid cooking for ${profile.cookingFuel}, and towel/foam draft stoppers.
- Required JSON shape:
{
  "summary": "1-2 sentence tailored overview for this home and AQI",
  "hacks": [
    {
      "id": "unique-kebab-id",
      "room": "Living Room" | "Kitchen" | "Bedroom" | "Entryway",
      "title": "Actionable hack title",
      "difficulty": "Zero-Cost" | "Low-Cost DIY" | "Upgrade",
      "estimatedCost": "e.g. ₹0 / $0 or Under ₹1,500",
      "stepByStep": ["Step 1...", "Step 2...", "Optional Step 3..."],
      "targetPollutant": "Exact pollutant reduced e.g. PM2.5, NO₂, VOCs, Indoor Dust Resuspension",
      "indoorReductionPercent": integer between 8 and 50,
      "impactExplanation": "Clear explanation of the pollutant mechanism and indoor AQI drop %"
    }
  ]
}`;

    const aiResult = await generateWithModelFallback({
      contents: prompt,
      systemInstruction,
      responseMimeType: "application/json",
      temperature: 0.35,
    });

    if (!aiResult) {
      return NextResponse.json(fallback);
    }

    try {
      const cleaned = aiResult.text
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      const parsedJson: unknown = JSON.parse(cleaned);
      const validated = GeminiIaqPayloadSchema.safeParse(parsedJson);

      if (!validated.success) {
        console.warn(
          "Gemini IAQ hacks JSON failed Zod validation, returning fallback:",
          validated.error.issues
        );
        return NextResponse.json(fallback);
      }

      const responsePayload: IaqHacksResponse = {
        summary: validated.data.summary,
        infiltrationBaselinePercent: 65,
        hacks: validated.data.hacks,
        source: "gemini",
        model: aiResult.model,
        generatedAt: new Date().toISOString(),
      };

      return NextResponse.json(responsePayload);
    } catch (err) {
      console.warn("Failed to parse Gemini IAQ hacks JSON:", err);
      return NextResponse.json(fallback);
    }
  } catch (error) {
    console.error("Unexpected iaq-hacks route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
