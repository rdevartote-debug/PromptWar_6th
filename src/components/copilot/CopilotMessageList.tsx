"use client";

import { useEffect, useRef } from "react";
import { FormattedMarkdown } from "@/components/FormattedMarkdown";
import type { CopilotMessage } from "@/lib/types";

interface CopilotMessageListProps {
  messages: CopilotMessage[];
  isStreaming: boolean;
}

export function CopilotMessageList({
  messages,
  isStreaming,
}: CopilotMessageListProps) {
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  const lastMessage = messages[messages.length - 1];
  const liveStatusText = isStreaming
    ? "VayuGuard Copilot is writing a response."
    : lastMessage?.role === "assistant" && lastMessage.id !== "welcome"
      ? `VayuGuard Copilot replied: ${lastMessage.content.slice(0, 240)}`
      : "";

  return (
    <div
      aria-busy={isStreaming}
      className="flex-1 overflow-y-auto px-5 py-4 space-y-3"
    >
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {liveStatusText}
      </div>
      {messages.map((msg) => {
        const isLastStreamingEmpty =
          isStreaming && msg.role === "assistant" && msg.content.length === 0;

        return (
          <div
            key={msg.id}
            className={`rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${
              msg.role === "user"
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
  );
}
