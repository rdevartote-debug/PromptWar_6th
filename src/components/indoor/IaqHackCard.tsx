"use client";

import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import type { IaqDifficulty, IaqHack } from "@/lib/types";

interface IaqHackCardProps {
  hack: IaqHack;
  isApplied: boolean;
  onToggle: (id: string) => void;
}

const DIFFICULTY_BADGE_CLASS: Record<IaqDifficulty, string> = {
  "Zero-Cost": "border-emerald-200 bg-emerald-50 text-emerald-800",
  "Low-Cost DIY": "border-amber-200 bg-amber-50 text-amber-900",
  Upgrade: "border-slate-300 bg-slate-100 text-slate-800",
};

export function IaqHackCard({ hack, isApplied, onToggle }: IaqHackCardProps) {
  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${
        isApplied
          ? "border-emerald-400 bg-emerald-50/25 shadow-xs"
          : "border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300"
      }`}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
              {hack.room}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                DIFFICULTY_BADGE_CLASS[hack.difficulty]
              }`}
            >
              {hack.difficulty}
            </span>
            <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600">
              {hack.estimatedCost}
            </span>
          </div>

          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono tabular-nums text-[11px] font-semibold text-emerald-800">
            −{hack.indoorReductionPercent}% Indoor
          </span>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-slate-900">{hack.title}</h2>
          <p className="mt-0.5 text-[11px] font-medium text-slate-500">
            Reduces: {hack.targetPollutant}
          </p>
        </div>

        <ol className="space-y-1.5">
          {hack.stepByStep.map((step, idx) => (
            <li
              key={`${hack.id}-step-${idx}`}
              className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed"
            >
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-100 font-mono text-[10px] font-semibold text-slate-700">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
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
          id={`iaq-impact-${hack.id}`}
          className="rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 text-[11px] space-y-1.5 leading-relaxed"
        >
          <span className="inline-flex items-center rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-700">
            How It Works &amp; Direct Impact
          </span>
          <p className="text-slate-700">
            <strong className="text-slate-900">
              Personal Health (~{hack.indoorReductionPercent}% less indoor smog):
            </strong>{" "}
            {hack.impactExplanation}
          </p>
          <p className="text-slate-600">
            <strong className="text-emerald-800">
              Environmental Impact:
            </strong>{" "}
            {hack.environmentalBenefit ||
              "Cuts wasted home energy and prevents extra soot or dust from building up."}
          </p>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
        <span className="text-[11px] text-slate-500">
          {isApplied
            ? "Counted in your home air score"
            : "See how this improves home air"}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={isApplied}
          aria-describedby={`iaq-impact-${hack.id}`}
          onClick={() => onToggle(hack.id)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer ${
            isApplied
              ? "border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800"
              : "border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50"
          }`}
        >
          {isApplied ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Done at Home</span>
            </>
          ) : (
            <>
              <Circle className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Try This</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
