"use client";

import { motion } from "framer-motion";
import { Send, Sparkles } from "lucide-react";

interface CopilotPromptComposerProps {
  aqi: number;
  starterPrompts: string[];
  input: string;
  isStreaming: boolean;
  onInputChange: (value: string) => void;
  onSubmitQuestion: (question: string) => void;
}

/**
 * Starter prompt chips and message composer form for the VayuGuard Copilot drawer.
 */
export function CopilotPromptComposer({
  aqi,
  starterPrompts,
  input,
  isStreaming,
  onInputChange,
  onSubmitQuestion,
}: CopilotPromptComposerProps) {
  return (
    <>
      <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-2.5">
        <div className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-500">
          <Sparkles className="h-3 w-3" />
          <span>Smart prompts for AQI {aqi}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {starterPrompts.map((prompt) => (
            <motion.button
              key={prompt}
              type="button"
              whileTap={{ scale: 0.98 }}
              disabled={isStreaming}
              onClick={() => onSubmitQuestion(prompt)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] text-slate-700 hover:border-slate-400 hover:text-slate-900 transition-colors cursor-pointer disabled:opacity-50 leading-snug"
            >
              {prompt}
            </motion.button>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmitQuestion(input);
        }}
        className="border-t border-slate-200 bg-white p-4"
      >
        <div className="flex items-center gap-2">
          <label htmlFor="copilot-chat-input" className="sr-only">
            Ask VayuGuard a question
          </label>
          <input
            id="copilot-chat-input"
            type="text"
            value={input}
            maxLength={500}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder="Ask anything—park time, masks, cooking smoke, or school runs..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
          <button
            type="submit"
            disabled={!input.trim() || isStreaming}
            aria-label="Send message"
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </form>
    </>
  );
}
