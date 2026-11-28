"use client";

import { useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpenCheck, Calculator, ShieldAlert, Wind, X } from "lucide-react";
import { useDialogFocusTrap } from "@/lib/use-dialog-focus-trap";

interface MethodologyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MethodologyModal({ isOpen, onClose }: MethodologyModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(isOpen, dialogRef, onClose);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
          />

          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="methodology-title"
            className="relative z-10 flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl focus:outline-none"
          >
            <div className="flex items-start justify-between border-b border-slate-200 bg-slate-50/70 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800">
                  <Calculator className="h-4 w-4" />
                </div>
                <div>
                  <h2
                    id="methodology-title"
                    className="text-base font-semibold text-slate-900"
                  >
                    How Impact &amp; Exposure Are Calculated
                  </h2>
                  <p className="text-xs text-slate-500">
                    Scientific baselines, emission factors, and indoor decay formulas used by VayuGuard AI
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close methodology modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 text-xs text-slate-700 leading-relaxed">
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <Wind className="h-4 w-4 text-slate-600" />
                  <span>1. AQI Breakpoints &amp; Cigarette Equivalence</span>
                </div>
                <p>
                  Live air quality is queried from Open-Meteo (PM2.5, PM10, NO₂, O₃, CO, SO₂, US AQI, European AQI). Risk tiers align with WHO 2021 guidelines (15 µg/m³ 24h target) and India CPCB / US EPA PM2.5 bands (Good ≤30, Moderate 31–60, Poor 61–120, Very Poor 121–250, Severe+ &gt;250 µg/m³). Cigarette equivalence uses the Berkeley Earth rule:{" "}
                  <code className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px]">
                    Cigarettes/day = 24h PM2.5 ÷ 22
                  </code>
                  .
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <BookOpenCheck className="h-4 w-4 text-slate-600" />
                  <span>2. Household &amp; Neighborhood Emission Factors</span>
                </div>
                <p>
                  Collective simulator projections use average passenger car tailpipe factors (~140–180 g CO₂/km, or{" "}
                  <code className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px]">
                    CO₂ Saved = km avoided × 0.16 kg/km
                  </code>
                  ) yielding ~4.2 kg CO₂/day (29.4 kg/week) and ~5.2 g/day tailpipe PM2.5 avoided per participating household replacing solo short-trip and cold-start loops via carpooling, errand batching, and zero-idling.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <Calculator className="h-4 w-4 text-slate-600" />
                  <span>3. Indoor PM2.5 Infiltration &amp; Compound Reduction</span>
                </div>
                <p>
                  Unfiltered urban apartments start at a 65% outdoor-to-indoor PM2.5 infiltration baseline (typical closed-window crack leakage in winter). Applied Indoor Air Lab steps combine multiplicatively —{" "}
                  <code className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px]">
                    Indoor_PM2.5 = (Outdoor_PM2.5 × 0.65) × Π(1 − rᵢ)
                  </code>{" "}
                  — so draft-sealing, wet-mopping, kitchen exhaust, and HEPA / Corsi-Rosenthal filtration follow realistic diminishing-returns attenuation without exceeding 100%.
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-2.5 text-amber-950">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
                <p>
                  <strong>Clinical Disclaimer:</strong> VayuGuard AI provides environmental exposure planning and civic advisories—not medical diagnosis or treatment. Always consult a qualified physician for acute symptoms such as wheezing, chest tightness, or persistent shortness of breath.
                </p>
              </div>
            </div>

            <div className="border-t border-slate-200 bg-white px-6 py-3.5 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
