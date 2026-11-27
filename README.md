# VayuGuard AI

**Atmospheric Civic-Tech Command Center for Family & Community Winter Smog Navigation**

VayuGuard AI is a GenAI-powered web application that translates raw hyperlocal air quality telemetry into actionable, personalized household protection schedules, room-by-room indoor air interventions, collective neighborhood action simulations, and grounded conversational guidance.

---

## 1. Problem Statement

Every winter, severe thermal inversions trap fine particulate matter (`PM2.5`), `NO₂`, and biomass smoke across South Asian and global urban basins—pushing Air Quality Index (AQI) levels past **400+ (Severe+)**. Families, parents, seniors, and Resident Welfare Associations (RWAs) face three urgent gaps:

1. **Static AQI numbers lack timing context:** A single daily AQI score does not tell parents when the diurnal boundary layer temporarily opens (e.g., `13:00–16:00`) for safe airing versus when nocturnal inversion traps peak (`02:00–09:00`).
2. **One-size-fits-all advisories ignore household realities:** Families without commercial HEPA purifiers, two-wheeler commuters, or households cooking on LPG/biomass need practical, budget-calibrated mitigations—not generic warnings.
3. **Individual action feels disconnected from collective impact:** Communities lack tools to quantify how neighborhood carpool pods, zero open-waste burning watches, and wet-sprinkling drives scale across 10 to 5,000 homes.

---

## 2. Key Features

- **Hyperlocal AQI Engine & Demo Scenario Switcher**
  - Live geolocation & city search powered by **Open-Meteo Geocoding + Air Quality + Weather APIs** (`PM2.5`, `PM10`, `NO₂`, `O₃`, `CO`, `SO₂`, US AQI, European AQI, and 24-hour hourly curves).
  - Instant **Demo Scenario Switcher** (`Live Location`, `Delhi Winter Peak [AQI 448]`, `Lahore/NCR Smog Emergency [AQI 385]`, `Bengaluru Moderate [AQI 112]`) with calibrated offline fallbacks.
  - Dynamic **5-Tier AQI Accent Bar** (`Good` Emerald, `Moderate` Amber, `Poor` Orange, `Very Poor` Rose, `Severe+` Deep Plum).
- **Family & Lifestyle Risk Profiler (`localStorage` persisted)**
  - Captures city, household size, sensitive groups (`Children under 10`, `Seniors 65+`, `Asthma / Respiratory`, `Pregnant members`), daily commute mode, dwelling type, cooking fuel (`LPG`, `Induction`, `Biomass`), air purifier ownership, cross-ventilation access, and budget tier (`Zero-cost DIY`, `Budget-friendly`, `Full Tech/HEPA`).
- **Dashboard Overview & 24-Hour Thermal Inversion Chart**
  - Hero AQI Card with US/EU AQI, dominant pollutant, **cigarette-equivalent inhalation burden**, and tailored household alert card.
  - Interactive Recharts `AreaChart` shading the **Best Ventilation Window** and **Peak Smog Lockdown** zones.
- **GenAI Daily Routine Planner (`/api/ai/routine`)**
  - Strict Zod-validated Gemini output generating a 2-sentence executive brief, 4 chronological protection blocks (`Early Morning`, `Midday / Commute`, `Evening`, `Night`), and 3 explainable low-emission swaps with live animated **Daily Impact Tracker** counters (`CO₂ Avoided`, `Exposure Reduced %`, `Clean Air Score`).
- **Indoor Air Lab & Interactive Simulator (`/api/ai/iaq-hacks`)**
  - Room-by-room (`Living Room`, `Kitchen`, `Bedroom`, `Entryway`) DIY & HEPA mitigation cards (including Corsi-Rosenthal box instructions when no purifier is owned).
  - Real-time **Indoor AQI Simulator** starting at `65%` outdoor infiltration baseline and dropping dynamically as hacks are toggled on, paired with a collapsible **Winter Smog Myth vs. Fact** guide.
- **Community Shield & Brief Generator (`/api/ai/community-brief`)**
  - **Collective Impact Multiplier** slider (`10–5,000` households) with Recharts `BarChart` visualizing weekly tailpipe `PM2.5` cut, `CO₂` tons saved, and equivalent cars off road.
  - Persistent **Neighborhood Clean-Air Pledges** (`Join Pledge` counters + `Post Local Pledge` form).
  - One-click **RWA / School WhatsApp Advisory Generator** with copy-to-clipboard.
- **Grounded Streaming "Ask VayuGuard" Copilot (`/api/ai/chat`)**
  - Slide-over drawer streaming concise markdown responses grounded in live AQI, hourly forecasts, and Family Profile, with non-diagnostic medical safety guardrails.

---

## 3. System Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│  Next.js 16 App Router UI ("Atmospheric Civic Tech" · Tailwind v4)   │
│  TopNav + Dynamic AQI Bar │ Dashboard │ Routine │ IAQ Lab │ Shield   │
│  FamilyProfileModal (localStorage) │ MethodologyModal │ CopilotDrawer│
└───────────────────────────────┬──────────────────────────────────────┘
                                │ REST + Streaming Fetch (Zod-validated)
┌───────────────────────────────▼──────────────────────────────────────┐
│  Next.js Server Route Handlers (/src/app/api/*)                      │
│  ├─ GET  /api/aqi               → Open-Meteo Geo, Air Quality & Met  │
│  ├─ POST /api/ai/routine        → Gemini JSON + Zod + Demo Fallback  │
│  ├─ POST /api/ai/iaq-hacks      → Gemini JSON + Zod + Demo Fallback  │
│  ├─ POST /api/ai/community-brief→ Gemini JSON + Zod + Demo Fallback  │
│  ├─ POST /api/ai/chat           → Streaming Gemini + Demo Fallback   │
│  └─ POST /api/ai/copilot        → Grounded Triage + Demo Fallback    │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Server-only GEMINI_API_KEY
┌───────────────────────────────▼──────────────────────────────────────┐
│  @google/genai (gemini-2.5-flash primary + resilient Flash fallback) │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 4. Scientific Impact Methodology

All calculations are also accessible in-app via the **"How Impact Is Calculated"** modal in the footer:

- **Air Quality Breakpoints & Cigarette Equivalence:** Aligned with WHO 2021 (`15 µg/m³` 24h PM2.5 target) and US EPA / CPCB breakpoints; 24-hour cigarette equivalence uses the Berkeley Earth heuristic (`~22 µg/m³ PM2.5 ≈ 1 cigarette/day`).
- **Vehicle & Household Emission Factors:** Collective simulator projections use urban passenger vehicle factors (`~140–180 g CO₂/km`, ~`4.2 kg CO₂/day` or `29.4 kg/week` avoided per household cutting solo short-trip & cold-start loops) and ~`5.2 g/day` tailpipe `PM2.5` avoided per household.
- **Indoor PM2.5 Infiltration & Compound Decay:** Unfiltered winter apartments start at a `65%` outdoor-to-indoor `PM2.5` infiltration ratio; applied room hacks combine multiplicatively (`Indoor_PM2.5 = Baseline × Π(1 − rᵢ)`) for realistic diminishing-returns attenuation.

---

## 5. Local Setup & Environment Variables

### Prerequisites
- Node.js `20+` (verified on Node `v24.14.0`) and `npm`

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.local.example .env.local
```

Edit `.env.local` and set your server-side Google Gemini API key:

```env
GEMINI_API_KEY=your_key_here
```

> **Security & Offline Resilience:** `GEMINI_API_KEY` is read strictly inside server-side route handlers via `src/lib/gemini.ts` and is never exposed to client bundles. `.env.local` is ignored by `.gitignore`. If `GEMINI_API_KEY` is omitted or rate-limited, all `/api/ai/*` routes seamlessly return calibrated **Demo Mode** fallbacks.

### Run & Verify

```bash
# Development server
npm run dev

# Production verification
npm run lint
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000) to explore VayuGuard AI.
