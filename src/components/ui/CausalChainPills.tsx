"use client";

import { ArrowRight } from "lucide-react";

/**
 * 3-step visual causal pill strip: Your Choice -> How It Works -> Direct Impact.
 */
export function CausalChainPills() {
  return (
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
  );
}
