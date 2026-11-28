# VayuGuard AI — Your Family's Winter Smog Copilot

**VayuGuard AI** is a GenAI-powered web assistant that helps families and neighborhoods stay safe during severe winter smog and urban air pollution. Instead of just showing a scary Air Quality Index (AQI) number, it turns live pollution data into simple daily routines, budget-friendly indoor air hacks, and low-emission habits—while clearly explaining _how_ and _why_ every choice protects your health and lowers local pollution.

🔗 **Live Demo:** `[Paste your Vercel URL here]`  
💻 **Repository:** `[Paste your public GitHub URL here]`

---

## 1. Chosen Vertical

**Climate Tech, Urban Sustainability & Family Public Health (Winter Smog & Air Pollution Mitigation)**

Every winter, millions of families across major cities face hazardous smog driven by cold weather traps (thermal inversion), vehicle exhaust, construction dust, and biomass burning. Existing weather and AQI apps only report the problem—they rarely tell a parent with an asthmatic child, a daily commuter, or a budget-conscious household what practical steps to take _right now_, or how their daily choices contribute to cleaner air.

VayuGuard AI sits at the intersection of **personal health protection** and **community-led emission reduction**.

---

## 2. Approach & Logic

Most air-quality tools fail everyday people for three reasons: the advice is too generic, the fixes are too expensive (assuming everyone owns high-end air purifiers), and people cannot see the real impact of changing their habits.

VayuGuard AI solves this using a simple three-step logic:

1. **Hyperlocal Grounding (Know What's Outside):**  
   Air pollution changes hour by hour. Early mornings and late nights trap smog near the ground, while afternoon sun often lifts it temporarily. Our app pulls live hourly pollution forecasts to find safe windows for airing out rooms and dangerous peaks to stay indoors.
2. **Lifestyle Personalization (Know Who's Inside):**  
   A retired senior with asthma living near a highway needs very different guidance than a remote worker in a high-rise apartment. By capturing a quick household profile (sensitive age groups, commute type, cooking fuel, purifier availability, and budget), the AI tailors every suggestion to real-life constraints.
3. **Explainable Action & Impact (Show the "Why"):**  
   People stick to sustainable habits when they see direct results. Every recommendation—whether switching a commute, wet-mopping instead of dry-sweeping, or batching errands—comes with a plain-English explanation and transparent impact numbers (estimated CO₂ saved, personal smog exposure reduced, and collective neighborhood impact).

---

## 3. How the Solution Works

VayuGuard AI is organized into five easy-to-use spaces that adapt their colors and urgency automatically based on how bad the air is:

### A. Live Dashboard & Safe-Window Tracker

- Fetches real-time air quality data (`PM2.5`, `PM10`, `NO₂`, `O₃`) for your city using the Open-Meteo Air Quality API.
- Translates confusing pollution numbers into everyday terms (like the approximate cigarette-equivalent exposure for the day).
- Displays a **24-hour smog curve** highlighting the safest time to open windows and the worst hours to keep doors sealed.
- Includes a **Demo Scenario Switcher** so anyone can test how the app adapts from _Moderate Air (AQI 112)_ to a _Severe Winter Smog Emergency (AQI 448)_ in one click.

### B. Family & Lifestyle Profiler

- A quick 30-second setup (saved directly in your browser—no login wall) that records household members, sensitive groups (kids, seniors, asthma), commute method, cooking fuel, and budget tier (_Zero-Cost DIY_, _Budget-Friendly_, or _Full Tech_).

### C. GenAI Low-Emission Daily Routine

- Powered by **Google Gemini (`gemini-2.5-flash`)**, this module creates a personalized 4-part daily plan (_Early Morning, Midday/Commute, Evening, Night_).
- Suggests 3 practical **Low-Emission Swaps** for the day (such as shifting a short car trip to public transit or induction/lid-on cooking).
- Checking off swaps updates a live **Daily Impact Tracker** showing CO₂ avoided and personal exposure reduced.

### D. Indoor Air Quality (IAQ) Lab & Simulator

- Generates room-by-room hacks (_Living Room, Kitchen, Bedroom, Entryway_) matched to the household's budget—including zero-cost fixes like wet-mopping, towel draft-stoppers, and DIY box-fan filters.
- Features an interactive **Indoor AQI Simulator**: toggle on the hacks you apply at home and watch your estimated indoor pollution drop in real time.
- Includes a **Myth vs. Fact** guide debunking common misconceptions (like relying on a few houseplants or cloth masks during severe smog).

### E. Community Smog Shield & AI Copilot

- **Collective Impact Multiplier:** A slider showing what happens when 10 to 5,000 families in a neighborhood adopt the same low-emission swaps together.
- **Local Pledges & RWA Advisory Generator:** Join neighborhood clean-air drives or generate a ready-to-share WhatsApp notice for housing societies and schools in one click.
- **Ask VayuGuard Copilot:** A slide-over AI chat that already knows your city's live AQI and family profile, ready to answer practical questions like _"Is it safe for my kids to play outside at 4 PM?"_

### Simple Technical Overview

| Part of the App         | Tool Used                                        | What It Does                                                                            |
| :---------------------- | :----------------------------------------------- | :-------------------------------------------------------------------------------------- |
| **Frontend & Backend**  | Next.js (App Router) + TypeScript + Tailwind CSS | Runs the user interface and secure server APIs in one place.                            |
| **GenAI Brain**         | Google Gemini API (`gemini-2.5-flash`) + Zod     | Generates structured daily plans, indoor hacks, community briefs, and live chat safely. |
| **Live Pollution Data** | Open-Meteo Air Quality & Geocoding APIs          | Provides free, real-time global AQI and 24-hour hourly forecasts.                       |
| **Charts & Visuals**    | Recharts + Lucide Icons + Framer Motion          | Draws interactive 24-hour smog curves and community impact graphs.                      |
| **Storage**             | Browser `localStorage`                           | Remembers family profiles and pledges instantly without requiring account signup.       |

### Architecture & Folder Map

```mermaid
flowchart TD
  User["Family / Community User"] --> Shell["VayuGuardShell + VayuGuardProvider"]
  Shell --> Dash["Dashboard + Winter Smog Strip"]
  Shell --> Routine["Daily Routine + Per-Member Care"]
  Shell --> IAQ["Indoor Air Lab + Simulator"]
  Shell --> Comm["Community Shield + Action Snapshot"]
  Shell --> Copilot["Ask VayuGuard Copilot Drawer"]
  Dash --> AqiApi["GET /api/aqi (Open-Meteo + TTL Cache)"]
  Routine --> AiApi["POST /api/ai/routine (Zod + Rate Limit + Gemini)"]
  IAQ --> IaqApi["POST /api/ai/iaq-hacks (Zod + Rate Limit + Gemini)"]
  Comm --> BriefApi["POST /api/ai/community-brief (Zod + Rate Limit + Gemini)"]
  Copilot --> ChatApi["POST /api/ai/chat (Streaming + Guardrails)"]
```

- `src/app/` — App Router entry (`page.tsx`, `layout.tsx`, `error.tsx`, `loading.tsx`, `not-found.tsx`) and `/api/**` route handlers
- `src/components/` — Feature-grouped UI (`ui/`, `dashboard/`, `routine/`, `indoor/`, `community/`, `copilot/`, `profile/`, `nav/`)
- `src/context/` & `src/hooks/` — Shared `VayuGuardProvider` state and custom hooks (`useAqiData`, `useAiSection`, `useCopilotChat`, `useFamilyProfile`, `useFocusTrap`, `useTablistKeyboard`)
- `src/lib/` & `src/data/` — Server-only AI runner, Zod schemas, bounded LRU/TTL cache, rate limiter, domain math, and typed JSON datasets

---

## 4. Assumptions Made

To keep the impact numbers transparent, educational, and realistic without requiring expensive hardware sensors, VayuGuard AI makes the following clearly stated assumptions:

1. **Indoor Pollution Baseline (~65% Infiltration):**  
   When a user does not have an indoor air quality monitor, we estimate baseline indoor `PM2.5` at roughly 65% of outdoor `PM2.5` (a typical average for urban homes with standard window/door sealing). Toggling indoor hacks applies documented percentage reductions to estimate improvement.
2. **Cigarette-Equivalent Metric:**  
   Follows the widely cited Berkeley Earth rule of thumb where breathing `~22 µg/m³` of `PM2.5` over 24 hours is roughly comparable in health burden to smoking one cigarette. This is used strictly as an intuitive awareness aid.
3. **Emission Savings Calculations:**  
   Daily CO₂ and tailpipe `PM2.5` savings are calculated using standard average emission factors (for example, ~0.18–0.21 kg CO₂ per km for an average passenger car) combined with typical urban trip distances. Actual savings vary by exact vehicle model, fuel quality, and traffic conditions.
4. **City-Level vs. Street-Level Air Data:**  
   Open-Meteo provides modeled regional and city-grid air quality readings. Hyperlocal hotspots (such as standing directly next to an idling truck or active construction site) may have higher pollution than the city average.
5. **Advisory, Not Medical Diagnosis:**  
   VayuGuard AI provides preventive lifestyle and environmental guidance based on general air-quality health guidelines (WHO/CPCB). It is not a medical device and never replaces advice from a qualified doctor during respiratory emergencies.
6. **Frictionless Demo & Resilience:**  
   User profiles and local pledges are stored locally in the browser so judges and new families can start immediately with zero sign-up barriers. If the Gemini API hits a rate limit or runs without a key during testing, structured fallback routines keep the experience functional.

---

## 5. Challenge Requirement Traceability Matrix

| Challenge Requirement                                                                    | VayuGuard AI Feature                                                                                                                                                                                                                                                                                                                                  | Source Files in Repository                                                                                                                                                                                                                                  |
| :--------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Help BOTH families AND communities navigate severe winter smog & urban air pollution** | Tailored Household Alert Engine + Family Profiler (`Children <10`, `Seniors 65+`, `Asthma`, `Pregnant`) + **Why Today's Smog Is Trapped** Winter Diagnostic Strip + Community Shield Hub with **Neighborhood Action Snapshot** & RWA/School WhatsApp Advisory Generator                                                                               | `src/components/dashboard/HourlySmogChartCard.tsx`, `src/components/FamilyProfileModal.tsx`, `src/lib/profile.ts`, `src/components/CommunityShieldView.tsx`, `src/components/community/CollectiveImpactCard.tsx`, `src/app/api/ai/community-brief/route.ts` |
| **Suggest low-emission daily routines**                                                  | GenAI 4-Block Chronological Schedule (_Early Morning, Midday/Commute, Evening, Night_) + **Tailored Care by Household Member** Strip + 3 Daily Low-Emission Swaps + **Today / This Week / 90-Day Winter** Projection Toggle                                                                                                                           | `src/components/DailyRoutineView.tsx`, `src/components/routine/MemberGuidanceStrip.tsx`, `src/components/routine/DailyImpactBanner.tsx`, `src/app/api/ai/routine/route.ts`, `src/lib/calculations.ts`                                                       |
| **Suggest indoor air quality (IAQ) hacks**                                               | Room-by-Room IAQ Lab (_Living Room, Kitchen, Bedroom, Entryway_) with Zero-Cost, DIY Corsi-Rosenthal & HEPA steps + Real-Time Indoor AQI Simulator + Myth vs. Fact Guide                                                                                                                                                                              | `src/components/IndoorAirLabView.tsx`, `src/components/indoor/IaqHackCard.tsx`, `src/app/api/ai/iaq-hacks/route.ts`                                                                                                                                         |
| **Suggest sustainable alternatives tailored to location & lifestyle**                    | Live Open-Meteo Geocoding/AQI + Demo Scenario Switcher + Prompts grounded in location, winter thermal inversion/cold-air dynamics, cooking fuel, commute mode & budget tier + Streaming "Ask VayuGuard" Copilot                                                                                                                                       | `src/app/api/aqi/route.ts`, `src/lib/presets.ts`, `src/app/api/ai/chat/route.ts`, `src/app/api/ai/copilot/route.ts`, `src/components/CopilotDrawer.tsx`, `src/lib/gemini.ts`                                                                                |
| **Clearly explain the direct impact of user choices**                                    | 3-Step **Your Choice → How It Works → Direct Impact** causal chains on every Routine Swap & IAQ Hack + Visible **Direct Impact** badges (Personal Health & Environmental) + **Neighborhood Action Snapshot** (_diesel buses removed, winter trees offset, block PM2.5 drop_) & Shareable Impact Card + _"How Impact Is Calculated"_ Methodology Modal | `src/components/routine/SustainableSwapCard.tsx`, `src/components/indoor/IaqHackCard.tsx`, `src/components/community/CollectiveImpactCard.tsx`, `src/components/MethodologyModal.tsx`                                                                       |

---

## 6. Run Locally

```bash
# 1. Clone the repository
git clone [your-repo-url]
cd vayuguard-ai

# 2. Install dependencies
npm install

# 3. Add your Gemini API key
cp .env.local.example .env.local
# Edit .env.local and set GEMINI_API_KEY=your_google_ai_studio_key

# 4. Start the development server
npm run dev
```

Open `http://localhost:3000` in your browser to explore VayuGuard AI.

### Testing & Verification Scripts

```bash
# Run unit, API route, and component tests once
npm test

# Run full verification suite (typecheck, lint, Vitest tests, and production build)
npm run verify
```
