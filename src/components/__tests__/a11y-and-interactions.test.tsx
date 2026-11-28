import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CommunityShieldView } from "@/components/CommunityShieldView";
import { CopilotDrawer } from "@/components/CopilotDrawer";
import { DailyRoutineView } from "@/components/DailyRoutineView";
import { FamilyProfileModal } from "@/components/FamilyProfileModal";
import { IndoorAirLabView } from "@/components/IndoorAirLabView";
import { VayuGuardDataProvider } from "@/components/VayuGuardDataContext";
import { VayuGuardShell } from "@/components/VayuGuardShell";
import { ViewsOverview } from "@/components/ViewsOverview";
import { SCENARIO_PRESETS } from "@/lib/presets";
import { DEFAULT_FAMILY_PROFILE } from "@/lib/profile";
import type { DailyRoutinePlan, IaqHacksResponse } from "@/lib/types";

async function expectNoA11yViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      "color-contrast": { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

const mockRoutinePlan: DailyRoutinePlan = {
  executiveSummary: "Heavy winter smog in Delhi; keep windows closed until midday.",
  memberGuidance: [
    {
      id: "member-kids",
      memberGroup: "Kids Under 10",
      timing: "Indoors until 13:00",
      rule: "Skip morning park play and wear a snug N95 mask on school runs.",
    },
  ],
  timeBlocks: [
    {
      id: "early-morning",
      periodLabel: "Early Morning",
      timeRange: "05:30 – 09:00",
      statusTag: "Keep Windows Sealed",
      riskLevel: "critical",
      headline: "Cold morning air traps thick smog low",
      actions: ["Keep doors shut", "Do wet mopping instead of dry sweeping"],
    },
  ],
  lowEmissionSwaps: [
    {
      id: "swap-1",
      category: "Smarter Trips",
      currentHabit: "Short solo car ride",
      sustainableAlternative: "Share 7:30 AM school carpool",
      directImpactMetrics: {
        co2SavedKg: 3.0,
        pm25AvoidedGrams: 5.0,
        personalExposureReductionPercent: 25,
      },
      whyItMatters: "Cold car engines emit 3x PM2.5 in the first 3 minutes.",
    },
  ],
  source: "demo-fallback",
  generatedAt: new Date().toISOString(),
};

const mockIaqResponse: IaqHacksResponse = {
  summary: "Tailored indoor air hacks for Delhi.",
  infiltrationBaselinePercent: 65,
  hacks: [
    {
      id: "hack-1",
      room: "Bedroom",
      title: "Wet Mop Instead of Dry Sweeping",
      difficulty: "Zero-Cost",
      estimatedCost: "₹0",
      stepByStep: ["Use a damp mop every morning.", "Wipe sills weekly."],
      targetPollutant: "Settled Floor Dust",
      indoorReductionPercent: 15,
      impactExplanation: "Traps settled smog dust cleanly without stirring it up.",
      environmentalBenefit: "Zero electricity or disposable filters required.",
    },
  ],
  source: "demo-fallback",
  generatedAt: new Date().toISOString(),
};

describe("Component Interactions & WCAG Accessibility (axe-core)", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("FamilyProfileModal supports editing, saving, and Escape dismissal with 0 axe violations", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSave = vi.fn();

    const { container, rerender } = render(
      <FamilyProfileModal
        isOpen={true}
        initialProfile={DEFAULT_FAMILY_PROFILE}
        onClose={onClose}
        onSave={onSave}
      />
    );

    await expectNoA11yViolations(container);

    await user.tab();
    await user.tab({ shift: true });

    const saveBtn = screen.getByRole("button", { name: /save family profile/i });
    await user.click(saveBtn);
    expect(onSave).toHaveBeenCalledTimes(1);

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <FamilyProfileModal
        isOpen={false}
        initialProfile={DEFAULT_FAMILY_PROFILE}
        onClose={onClose}
        onSave={onSave}
      />
    );
  });

  it("DailyRoutineView toggles swaps, updates projection horizon, and passes axe", async () => {
    const user = userEvent.setup();
    globalThis.fetch = vi.fn(async () => Response.json(mockRoutinePlan)) as typeof fetch;

    const { container } = render(
      <VayuGuardDataProvider>
        <DailyRoutineView
          scenario={SCENARIO_PRESETS["delhi-winter-peak"]}
          familyProfile={DEFAULT_FAMILY_PROFILE}
          onOpenProfileModal={vi.fn()}
        />
      </VayuGuardDataProvider>
    );

    const swapSwitch = await screen.findByRole("switch", {
      name: /smarter trips/i,
    });
    await user.click(swapSwitch);
    expect(swapSwitch).toHaveAttribute("aria-checked", "true");

    const weekBtn = screen.getByRole("button", { name: /this week/i });
    await user.click(weekBtn);
    expect(weekBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/this week\)/i)).toBeInTheDocument();

    await expectNoA11yViolations(container);
  });

  it("CommunityShieldView slider updates aria-valuetext and passes axe", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CommunityShieldView
        scenario={SCENARIO_PRESETS["delhi-winter-peak"]}
        familyProfile={DEFAULT_FAMILY_PROFILE}
      />
    );

    const presetBtn = screen.getByRole("button", { name: "1,000" });
    await user.click(presetBtn);

    const slider = screen.getByRole("slider", {
      name: /participating households/i,
    });
    expect(slider).toHaveAttribute("aria-valuetext", "1,000 participating households");

    await expectNoA11yViolations(container);
  });

  it("Dashboard, IndoorAirLabView, and CopilotDrawer pass axe accessibility checks", async () => {
    globalThis.fetch = vi.fn(async () => Response.json(mockIaqResponse)) as typeof fetch;

    const dash = render(
      <VayuGuardDataProvider>
        <ViewsOverview
          scenario={SCENARIO_PRESETS["delhi-winter-peak"]}
          activeTab="dashboard"
          familyProfile={DEFAULT_FAMILY_PROFILE}
          onOpenCopilot={vi.fn()}
          onOpenProfileModal={vi.fn()}
        />
      </VayuGuardDataProvider>
    );
    await expectNoA11yViolations(dash.container);

    const iaq = render(
      <VayuGuardDataProvider>
        <IndoorAirLabView
          scenario={SCENARIO_PRESETS["delhi-winter-peak"]}
          familyProfile={DEFAULT_FAMILY_PROFILE}
          onOpenProfileModal={vi.fn()}
        />
      </VayuGuardDataProvider>
    );
    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: /wet mop instead of dry sweeping/i,
        })
      ).toBeInTheDocument();
    });
    await expectNoA11yViolations(iaq.container);

    const copilot = render(
      <CopilotDrawer
        isOpen={true}
        onClose={vi.fn()}
        scenario={SCENARIO_PRESETS["delhi-winter-peak"]}
        familyProfile={DEFAULT_FAMILY_PROFILE}
      />
    );
    await expectNoA11yViolations(copilot.container);
  });

  it("multi-step integration: switches Demo Scenario, navigates to Daily Routine, and toggles swap with live status update", async () => {
    const user = userEvent.setup();
    globalThis.fetch = vi.fn(async () => Response.json(mockRoutinePlan)) as typeof fetch;

    render(<VayuGuardShell />);

    const scenarioSelect = screen.getByLabelText(/demo scenario switcher/i);
    await user.selectOptions(scenarioSelect, "bengaluru-moderate");

    expect(screen.getByRole("status")).toHaveTextContent(/bengaluru/i);
    expect(screen.getByRole("status")).toHaveTextContent(/112/);

    const routineTab = screen.getByRole("tab", { name: /daily routine/i });
    await user.click(routineTab);
    expect(screen.getByRole("status")).toHaveTextContent(/daily routine/i);

    const swapSwitch = await screen.findByRole("switch", {
      name: /smarter trips/i,
    });
    await user.click(swapSwitch);
    expect(swapSwitch).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText(/1 of 1 daily swaps committed/i)).toBeInTheDocument();
  });
});
