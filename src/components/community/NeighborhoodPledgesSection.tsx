"use client";

import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { CheckCircle2, MapPin, Plus, ShieldCheck, Users, X } from "lucide-react";
import { CreatePledgeForm } from "@/components/community/CreatePledgeForm";
import type { AirQualityScenario, CommunityPledge } from "@/lib/types";

interface NeighborhoodPledgesSectionProps {
  scenario: AirQualityScenario;
  pledges: CommunityPledge[];
  onToggleJoin: (id: string) => void;
  onCreatePledge: (pledge: CommunityPledge) => void;
}

export function NeighborhoodPledgesSection({
  scenario,
  pledges,
  onToggleJoin,
  onCreatePledge,
}: NeighborhoodPledgesSectionProps) {
  const [isPostFormOpen, setIsPostFormOpen] = useState(false);
  const joinedCount = pledges.filter((p) => p.joined).length;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Local Clean-Air Drives You Can Join
            </h2>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono tabular-nums text-[11px] font-medium text-slate-600">
              {joinedCount} joined
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Join a local drive or start a new one for your building, school gate, or lane.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsPostFormOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all cursor-pointer"
        >
          {isPostFormOpen ? (
            <>
              <X className="h-3.5 w-3.5" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              <span>Post Local Pledge</span>
            </>
          )}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {isPostFormOpen && (
          <CreatePledgeForm
            scenario={scenario}
            onCancel={() => setIsPostFormOpen(false)}
            onCreate={(created) => {
              onCreatePledge(created);
              setIsPostFormOpen(false);
            }}
          />
        )}
      </AnimatePresence>

      <div className="grid gap-4 md:grid-cols-2">
        {pledges.map((pledge) => (
          <article
            key={pledge.id}
            className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${
              pledge.joined
                ? "border-emerald-400 bg-emerald-50/25 shadow-xs"
                : "border-slate-200/80 bg-white hover:border-slate-300"
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                  {pledge.category}
                </span>
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                  {pledge.impactTag}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {pledge.title}
                </h3>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span>{pledge.neighborhood}</span>
                </p>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {pledge.description}
              </p>

              <div
                id={`pledge-impact-${pledge.id}`}
                className="rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-[11px] space-y-1 leading-snug"
              >
                <span className="inline-flex items-center rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-700">
                  Direct Impact
                </span>
                <p className="text-slate-700">
                  <strong className="text-slate-900">Personal Health:</strong>{" "}
                  {pledge.personalHealthImpact ??
                    "Lowers toxic winter smoke breathed around your homes and school gates."}
                </p>
                <p className="text-slate-600">
                  <strong className="text-emerald-800">
                    Environmental Impact:
                  </strong>{" "}
                  {pledge.environmentalImpact ?? pledge.impactTag}
                </p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                <strong className="font-mono tabular-nums text-slate-900">
                  {pledge.participants}
                </strong>{" "}
                families
              </span>

              <button
                type="button"
                role="switch"
                aria-checked={pledge.joined}
                aria-describedby={`pledge-impact-${pledge.id}`}
                onClick={() => onToggleJoin(pledge.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer ${
                  pledge.joined
                    ? "border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800"
                    : "border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50"
                }`}
              >
                {pledge.joined ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Joined Pledge</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    <span>Join Pledge</span>
                  </>
                )}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
