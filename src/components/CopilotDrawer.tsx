"use client";

import { useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CopilotDrawerHeader } from "@/components/copilot/CopilotDrawerHeader";
import { CopilotMessageList } from "@/components/copilot/CopilotMessageList";
import { CopilotPromptComposer } from "@/components/copilot/CopilotPromptComposer";
import { useCopilotChat } from "@/hooks/useCopilotChat";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { getAqiTierTheme } from "@/lib/calculations";
import type { AirQualityScenario, FamilyProfile } from "@/lib/types";

interface CopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  scenario: AirQualityScenario;
  familyProfile: FamilyProfile;
}

/**
 * Slide-over AI Copilot drawer for contextual respiratory & smog Q&A.
 */
export function CopilotDrawer({
  isOpen,
  onClose,
  scenario,
  familyProfile,
}: CopilotDrawerProps) {
  const drawerRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(isOpen, drawerRef, onClose);

  const { input, setInput, isStreaming, messages, starterPrompts, sendQuestion } =
    useCopilotChat(scenario, familyProfile);

  const theme = getAqiTierTheme(scenario.aqi, scenario.pollutants.pm25);

  function handleSubmitQuestion(questionText: string) {
    void sendQuestion(questionText);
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

          <motion.div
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
              onSubmitQuestion={handleSubmitQuestion}
            />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
