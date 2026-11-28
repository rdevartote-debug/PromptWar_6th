"use client";

import { Users } from "lucide-react";
import type { MemberCareTip } from "@/lib/types";

interface MemberGuidanceStripProps {
  guidance: MemberCareTip[];
}

/**
 * Displays per-member tailored daily rules derived from the household's
 * selected sensitive groups and primary commute mode.
 */
export function MemberGuidanceStrip({ guidance }: MemberGuidanceStripProps) {
  if (guidance.length === 0) return null;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            Tailored Care by Household Member
          </h2>
        </div>
        <span className="text-[11px] text-slate-500">
          Personalized for your family profile
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {guidance.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900">
                {item.memberGroup}
              </span>
              <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                {item.timing}
              </span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{item.rule}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
