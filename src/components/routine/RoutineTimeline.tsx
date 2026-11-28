"use client";

import { Clock } from "lucide-react";
import type { RoutineRiskLevel, RoutineTimeBlock } from "@/lib/types";

interface RoutineTimelineProps {
  timeBlocks: RoutineTimeBlock[];
}

const RISK_STYLES: Record<
  RoutineRiskLevel,
  { badge: string; dot: string; ring: string }
> = {
  low: {
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-500",
    ring: "ring-emerald-100",
  },
  moderate: {
    badge: "bg-amber-50 text-amber-900 border-amber-200",
    dot: "bg-amber-500",
    ring: "ring-amber-100",
  },
  high: {
    badge: "bg-orange-50 text-orange-900 border-orange-200",
    dot: "bg-orange-500",
    ring: "ring-orange-100",
  },
  critical: {
    badge: "bg-rose-50 text-rose-900 border-rose-200",
    dot: "bg-rose-600",
    ring: "ring-rose-100",
  },
};

export function RoutineTimeline({ timeBlocks }: RoutineTimelineProps) {
  return (
    <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Hour-by-Hour Family Schedule
          </h2>
          <p className="text-xs text-slate-500">
            Built around your commute, family health needs, and when outside smog rises or clears
          </p>
        </div>
        <Clock className="h-4 w-4 text-slate-400" />
      </div>

      <div className="relative pl-6 space-y-6 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
        {timeBlocks.map((block) => {
          const style = RISK_STYLES[block.riskLevel];
          return (
            <div key={block.id} className="relative">
              <span
                className={`absolute -left-6 top-1.5 h-4.5 w-4.5 rounded-full border-2 border-white ring-4 ${style.dot} ${style.ring}`}
              />

              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {block.periodLabel}
                    </span>
                    <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono tabular-nums text-[11px] text-slate-600">
                      {block.timeRange}
                    </span>
                  </div>

                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.badge}`}
                  >
                    {block.statusTag}
                  </span>
                </div>

                <p className="mt-2 text-xs font-semibold text-slate-800">
                  {block.headline}
                </p>

                <ul className="mt-2 space-y-1.5">
                  {block.actions.map((action, idx) => (
                    <li
                      key={`${block.id}-act-${idx}`}
                      className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed"
                    >
                      <span className="mt-1.5 h-1 w-1 rounded-full bg-slate-400 shrink-0" />
                      <span>{action}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-[11px] space-y-1">
                  <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-700">
                    Direct Impact
                  </span>
                  <p className="text-slate-700">
                    <strong className="text-slate-900">Personal Health:</strong>{" "}
                    {block.directImpact?.personalHealth ??
                      "Lowers the amount of winter smog your family breathes during this window."}
                  </p>
                  <p className="text-slate-600">
                    <strong className="text-emerald-800">
                      Environmental Impact:
                    </strong>{" "}
                    {block.directImpact?.environmental ??
                      "Reduces local tailpipe exhaust, cooking smoke, or wasted home energy."}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
