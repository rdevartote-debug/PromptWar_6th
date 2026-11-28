"use client";

import { IaqHackCard } from "@/components/indoor/IaqHackCard";
import type { IaqHack } from "@/lib/types";

interface IaqFilteredGridProps {
  hacks: IaqHack[];
  appliedHackIds: string[];
  onToggleHack: (id: string) => void;
  onResetFilters: () => void;
}

/**
 * Renders the filtered grid of indoor air quality hack cards or an empty-state
 * filter reset prompt when no hacks match.
 */
export function IaqFilteredGrid({
  hacks,
  appliedHackIds,
  onToggleHack,
  onResetFilters,
}: IaqFilteredGridProps) {
  if (hacks.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
        No hacks match the selected room and difficulty filters. Try selecting{" "}
        <button
          type="button"
          onClick={onResetFilters}
          className="font-semibold text-slate-900 underline cursor-pointer"
        >
          All Rooms &amp; All Levels
        </button>
        .
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {hacks.map((hack) => (
        <IaqHackCard
          key={hack.id}
          hack={hack}
          isApplied={appliedHackIds.includes(hack.id)}
          onToggle={onToggleHack}
        />
      ))}
    </div>
  );
}
