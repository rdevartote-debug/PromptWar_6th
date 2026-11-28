"use client";

import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Circle, FlaskConical } from "lucide-react";
import type { LowEmissionSwap } from "@/lib/types";

interface SustainableSwapCardProps {
  swap: LowEmissionSwap;
  isChecked: boolean;
  onToggle: (id: string) => void;
}

export function SustainableSwapCard({
  swap,
  isChecked,
  onToggle,
}: SustainableSwapCardProps) {
  return (
    <motion.div
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.12 }}
      className={`rounded-xl border p-4 transition-all ${
        isChecked
          ? "border-emerald-400 bg-emerald-50/40 shadow-xs"
          : "border-slate-200/80 bg-white hover:border-slate-300"
      }`}
    >
      <button
        type="button"
        role="switch"
        aria-checked={isChecked}
        aria-describedby={`swap-impact-${swap.id}`}
        onClick={() => onToggle(swap.id)}
        className="flex w-full items-start gap-3 text-left cursor-pointer"
      >
        <div className="mt-0.5 shrink-0">
          {isChecked ? (
            <motion.div
              initial={{ scale: 0.7 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 450, damping: 22 }}
            >
              <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            </motion.div>
          ) : (
            <Circle className="h-5 w-5 text-slate-300 hover:text-slate-500" aria-hidden="true" />
          )}
        </div>
        <div className="flex-1 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {swap.category}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                isChecked
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {isChecked ? "Committed" : "I'll Do This"}
            </span>
          </div>

          <div className="space-y-1 text-xs">
            <p className="text-slate-500 line-through decoration-slate-300">
              {swap.currentHabit}
            </p>
            <p className="flex items-start gap-1.5 font-semibold text-slate-900">
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>{swap.sustainableAlternative}</span>
            </p>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700">
              1. Your Choice
            </span>
            <ArrowRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
            <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-900">
              2. How It Works
            </span>
            <ArrowRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-900">
              3. Direct Impact
            </span>
          </div>

          <div
            id={`swap-impact-${swap.id}`}
            className="mt-2 rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-2.5 py-2 text-[11px] space-y-1"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-semibold uppercase tracking-wider text-[10px] text-emerald-900">
                Direct Impact
              </span>
              <div className="flex flex-wrap gap-1">
                <span className="rounded border border-emerald-200 bg-white px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-semibold text-emerald-800">
                  −{swap.directImpactMetrics.personalExposureReductionPercent}%
                  smog breathed
                </span>
                <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-medium text-slate-700">
                  −{swap.directImpactMetrics.co2SavedKg} kg CO₂ · −
                  {swap.directImpactMetrics.pm25AvoidedGrams} g PM2.5
                </span>
              </div>
            </div>
            <p className="text-slate-700 leading-snug">
              <strong className="text-slate-900">Personal Health:</strong> Cuts
              the smog your family breathes by ~
              {swap.directImpactMetrics.personalExposureReductionPercent}%.
            </p>
            <p className="text-slate-600 leading-snug">
              <strong className="text-emerald-900">
                Environmental Impact:
              </strong>{" "}
              Keeps {swap.directImpactMetrics.co2SavedKg} kg CO₂ and{" "}
              {swap.directImpactMetrics.pm25AvoidedGrams} g of fine smoke out of
              local air.
            </p>
          </div>
        </div>
      </button>

      <div className="mt-3 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-[11px] text-slate-600 leading-relaxed">
        <span className="inline-flex items-center gap-1 font-semibold text-slate-800 mr-1">
          <FlaskConical className="h-3 w-3 text-slate-500" />
          How It Works:
        </span>
        {swap.whyItMatters}
      </div>
    </motion.div>
  );
}
