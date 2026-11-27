"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Send, Sparkles, X } from "lucide-react";
import { FormattedMarkdown } from "@/components/FormattedMarkdown";
import { getAqiTierTheme } from "@/lib/aqi";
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
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "### Ask VayuGuard Copilot\nI am grounded in your live AQI feed, 24-hour inversion forecast, and Household Profile. Ask about outdoor play windows, DIY filtration, or commute safety.",
      timestamp: "Ready",
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const theme = getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25);

  const starterPrompts = useMemo(() => {
    const { bestWindow } = scenario.ventilationAnalysis;
    const isSevere = scenario.pollutants.pm25 > 120;
    return [
      isSevere
        ? `Is it safe for my kids to play outside at ${bestWindow.startHour}?`
        : "Is it safe for my kids to play outside at 4 PM?",
      familyProfile.ownsAirPurifier
        ? "How should I run my air purifier tonight?"
        : "How do I make a low-cost air purifier tonight?",
      "Best low-emission way to commute tomorrow?",
      "Why does smog get worse after sunset?",
    ];
  }, [familyProfile.ownsAirPurifier, scenario.pollutants.pm25, scenario.ventilationAnalysis]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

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
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setInput("");
    setIsStreaming(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      const mode =
        modeHeader === "gemini" ? "gemini" : ("offline-guidance" as const);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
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
    } catch {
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
      setIsStreaming(false);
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
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-900/25 backdrop-blur-[1px]"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            role="dialog"
            aria-modal="true"
            aria-label="Ask VayuGuard AI Copilot Drawer"
            className="fixed right-0 top-0 bottom-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
          >
            {/* Dynamic AQI Accent Strip */}
            <div className={`h-1.5 w-full ${theme.barClass}`} />

            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-900 text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Ask VayuGuard Copilot
                  </h2>
                  <p className="text-xs text-slate-500">
                    {scenario.shortLabel} ·{" "}
                    <span className="font-mono tabular-nums font-medium">
                      AQI {scenario.aqi}
                    </span>{" "}
                    · {familyProfile.totalMembers} members
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close AI Copilot drawer"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Grounded Telemetry Context Banner */}
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-2.5 text-xs text-slate-600 flex items-center justify-between gap-2">
              <span>
                PM2.5:{" "}
                <strong className="font-mono tabular-nums text-slate-900">
                  {scenario.pollutants.pm25} µg/m³
                </strong>
              </span>
              <span>
                Air Window:{" "}
                <strong className="font-mono tabular-nums text-slate-900">
                  {scenario.ventilationAnalysis.bestWindow.startHour}–
                  {scenario.ventilationAnalysis.bestWindow.endHour}
                </strong>
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${theme.pillBgClass} ${theme.pillTextClass} ${theme.pillBorderClass}`}
              >
                {theme.label}
              </span>
            </div>

            {/* Streaming Message Feed */}
            <div
              aria-live="polite"
              aria-relevant="additions text"
              className="flex-1 overflow-y-auto px-5 py-4 space-y-3"
            >
              {messages.map((msg) => {
                const isLastStreamingEmpty =
                  isStreaming &&
                  msg.role === "assistant" &&
                  msg.content.length === 0;

                return (
                  <div
                    key={msg.id}
                    className={`rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${msg.role === "user"
                      ? "ml-6 border-slate-900 bg-slate-900 text-white"
                      : "mr-3 border-slate-200 bg-slate-50/70 text-slate-800"
                      }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between text-[10px] opacity-75">
                      <span className="font-semibold uppercase tracking-wider">
                        {msg.role === "user"
                          ? "You"
                          : msg.mode === "gemini"
                            ? `VayuGuard (${msg.model ?? "Gemini"})`
                            : msg.mode === "offline-guidance"
                              ? "VayuGuard (Demo Mode)"
                              : "VayuGuard AI"}
                      </span>
                      <span>{msg.timestamp}</span>
                    </div>

                    {msg.role === "user" ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : isLastStreamingEmpty ? (
                      <div className="flex items-center gap-1.5 py-1 text-slate-500">
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-500 animate-bounce [animation-delay:-0.3s]" />
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-500 animate-bounce [animation-delay:-0.15s]" />
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-500 animate-bounce" />
                        <span className="ml-1 text-[11px]">
                          Checking hourly curve &amp; family profile…
                        </span>
                      </div>
                    ) : (
                      <FormattedMarkdown content={msg.content} />
                    )}
                  </div>
                );
              })}
              <div ref={scrollEndRef} />
            </div>

            {/* 4 Smart Starter Prompt Chips */}
            <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-2.5">
              <div className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <Sparkles className="h-3 w-3" />
                <span>Smart prompts for AQI {scenario.aqi}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isStreaming}
                    onClick={() => void sendQuestion(prompt)}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] text-slate-700 hover:border-slate-400 hover:text-slate-900 transition-colors cursor-pointer disabled:opacity-50 leading-snug"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendQuestion(input);
              }}
              className="border-t border-slate-200 bg-white p-4"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about playtimes, masks, DIY purifiers, or smog..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isStreaming}
                  aria-label="Send message"
                  className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
