"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildAirQualityRequestPayload } from "@/lib/aqi-payload";
import type { AirQualityScenario, CopilotMessage, FamilyProfile } from "@/lib/types";

let messageSeq = 0;
function nextMessageId(prefix: string): string {
  messageSeq += 1;
  return `${prefix}-${messageSeq}`;
}

function buildWelcomeMessage(): CopilotMessage {
  return {
    id: "welcome",
    role: "assistant",
    content:
      "### Ask VayuGuard\nAsk anything about today's air—like when kids can play outside, how to block smog at home without a purifier, or what mask to wear on your commute.",
    timestamp: "Ready",
  };
}

/**
 * Manages streaming chat messages, starter prompts, and AbortController
 * lifecycle for the Ask VayuGuard Copilot drawer.
 */
export function useCopilotChat(
  scenario: AirQualityScenario,
  familyProfile: FamilyProfile
) {
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [messages, setMessages] = useState<CopilotMessage[]>([buildWelcomeMessage()]);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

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

    const historyForApi = [...messages.filter((m) => m.id !== "welcome"), userMsg]
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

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
            ...buildAirQualityRequestPayload(scenario),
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

      if (!res.ok || !res.body) throw new Error(`Chat API returned ${res.status}`);

      const mode: CopilotMessage["mode"] =
        res.headers.get("X-Vayuguard-Mode") === "gemini" ? "gemini" : "offline-guidance";
      const modelHeader = res.headers.get("X-Vayuguard-Model") ?? undefined;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (!controller.signal.aborted) {
        const { done, value } = await reader.read();
        if (done || controller.signal.aborted) break;
        const chunkText = decoder.decode(value, { stream: true });
        if (!chunkText) continue;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: m.content + chunkText, mode, model: modelHeader }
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
                  "I couldn't connect right now—please check your connection and try again in a moment.",
                mode: "offline-guidance",
              }
            : m
        )
      );
    } finally {
      if (!controller.signal.aborted) setIsStreaming(false);
    }
  }

  return {
    input,
    setInput,
    isStreaming,
    messages,
    starterPrompts,
    sendQuestion,
  };
}
