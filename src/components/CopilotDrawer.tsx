"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CopilotDrawerHeader } from "@/components/copilot/CopilotDrawerHeader";
import { CopilotMessageList } from "@/components/copilot/CopilotMessageList";
import { CopilotPromptComposer } from "@/components/copilot/CopilotPromptComposer";
import { getAqiTierTheme } from "@/lib/calculations";
import { useDialogFocusTrap } from "@/lib/use-dialog-focus-trap";
import type {
  AirQualityScenario,
  CopilotMessage,
  FamilyProfile,
} from "@/lib/types";

interface CopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  scenario: AirQualityScenario;
  familyProfile: FamilyProfile;
}

let messageSeq = 0;
function nextMessageId(prefix: string): string {
  messageSeq += 1;
  return `${prefix}-${messageSeq}`;
}

export function CopilotDrawer({
  isOpen,
  onClose,
  scenario,
  familyProfile,
}: CopilotDrawerProps) {
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);

  useDialogFocusTrap(isOpen, drawerRef, onClose);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "### Ask VayuGuard\nAsk anything about today's air—like when kids can play outside, how to block smog at home without a purifier, or what mask to wear on your commute.",
      timestamp: "Ready",
    },
  ]);

  const theme = getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25);

  const starterPrompts = useMemo(() => {
    const { bestWindow } = scenario.ventilationAnalysis;
    const isSevere = scenario.pollutants.pm25 > 120;
    return [
      isSevere
        ? `Is it safe to take my kids to the park around ${bestWindow.startHour}?`
        : "Is it safe to take my kids to the park at 5 PM?",
      familyProfile.ownsAirPurifier
        ? "How should I run my air purifier tonight?"
        : "How do I keep smog out without an air purifier?",
      "What should I wear on my scooter ride to work?",
      "Why does the smog get worse right after sunset?",
    ];
  }, [
    familyProfile.ownsAirPurifier,
    scenario.pollutants.pm25,
    scenario.ventilationAnalysis,
  ]);

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || isStreaming) return;

    const nowLabel = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const userMsg: CopilotMessage = {
      id: nextMessageId("user"),
      role: "user",
      content: trimmed,
      timestamp: nowLabel,
    };

    const assistantId = nextMessageId("assistant");
    const placeholderAssistant: CopilotMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: nowLabel,
    };

    const historyForApi = [
      ...messages.filter((m) => m.id !== "welcome"),
      userMsg,
    ]
      .slice(-10)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setInput("");
    setIsStreaming(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: historyForApi,
          airQuality: {
            locationName: scenario.locationName,
            aqi: scenario.aqi,
            pm25: scenario.pollutants.pm25,
            pm10: scenario.pollutants.pm10,
            windKmh: scenario.weather.windKmh,
            inversionRisk: scenario.weather.inversionRisk,
            bestWindow: scenario.ventilationAnalysis.bestWindow,
            lockdownZones: scenario.ventilationAnalysis.lockdownZones,
            hourlySample: scenario.hourlyTrend.map((pt) => ({
              hour: pt.hour,
              pm25: pt.pm25,
              aqi: pt.aqi,
            })),
          },
          profile: {
            totalMembers: familyProfile.totalMembers,
            sensitiveGroups: familyProfile.sensitiveGroups,
            commuteMode: familyProfile.commuteMode,
            dwellingType: familyProfile.dwellingType,
            cookingFuel: familyProfile.cookingFuel,
            ownsAirPurifier: familyProfile.ownsAirPurifier,
            hasCrossVentilation: familyProfile.hasCrossVentilation,
            budgetPreference: familyProfile.budgetPreference,
          },
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Chat API returned ${res.status}`);
      }

      const modeHeader = res.headers.get("X-Vayuguard-Mode");
      const modelHeader = res.headers.get("X-Vayuguard-Model") ?? undefined;
      const mode: CopilotMessage["mode"] =
        modeHeader === "gemini" ? "gemini" : "offline-guidance";

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        if (controller.signal.aborted) break;
        const { done, value } = await reader.read();
        if (done || controller.signal.aborted) break;
        const chunkText = decoder.decode(value, { stream: true });
        if (!chunkText) continue;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                ...m,
                content: m.content + chunkText,
                mode,
                model: modelHeader,
              }
              : m
          )
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
              ...m,
              content:
                "Could not reach `/api/ai/chat`. Please retry in a moment.",
              mode: "offline-guidance",
            }
            : m
        )
      );
    } finally {
      if (!controller.signal.aborted) {
        setIsStreaming(false);
      }
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-900/25 backdrop-blur-[1px]"
          />

          <motion.aside
            ref={drawerRef}
            tabIndex={-1}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="copilot-drawer-title"
            className="fixed right-0 top-0 bottom-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl focus:outline-none"
          >
            <CopilotDrawerHeader
              scenario={scenario}
              theme={theme}
              totalMembers={familyProfile.totalMembers}
              onClose={onClose}
            />

            <CopilotMessageList messages={messages} isStreaming={isStreaming} />

            <CopilotPromptComposer
              aqi={scenario.aqi}
              starterPrompts={starterPrompts}
              input={input}
              isStreaming={isStreaming}
              onInputChange={setInput}
              onSubmitQuestion={(q) => void sendQuestion(q)}
            />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
