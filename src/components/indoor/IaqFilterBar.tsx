"use client";

import { useRef } from "react";
import { BedDouble, DoorOpen, Home, Sofa, Utensils } from "lucide-react";
import type { IaqDifficulty, IaqHack, IaqRoom } from "@/lib/types";

interface IaqFilterBarProps {
  hacks: IaqHack[];
  selectedRoom: "All" | IaqRoom;
  selectedDifficulty: "All Levels" | IaqDifficulty;
  onSelectRoom: (room: "All" | IaqRoom) => void;
  onSelectDifficulty: (diff: "All Levels" | IaqDifficulty) => void;
}

const ROOM_FILTERS: Array<{
  id: "All" | IaqRoom;
  label: string;
  icon: typeof Home;
}> = [
  { id: "All", label: "All Rooms", icon: Home },
  { id: "Living Room", label: "Living Room", icon: Sofa },
  { id: "Kitchen", label: "Kitchen", icon: Utensils },
  { id: "Bedroom", label: "Bedroom", icon: BedDouble },
  { id: "Entryway", label: "Entryway", icon: DoorOpen },
];

const DIFFICULTY_FILTERS: Array<"All Levels" | IaqDifficulty> = [
  "All Levels",
  "Zero-Cost",
  "Low-Cost DIY",
  "Upgrade",
];

export function IaqFilterBar({
  hacks,
  selectedRoom,
  selectedDifficulty,
  onSelectRoom,
  onSelectDifficulty,
}: IaqFilterBarProps) {
  const roomTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleRoomKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % ROOM_FILTERS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + ROOM_FILTERS.length) % ROOM_FILTERS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = ROOM_FILTERS.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const targetRoom = ROOM_FILTERS[nextIndex];
    if (targetRoom) {
      onSelectRoom(targetRoom.id);
      roomTabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div
        role="tablist"
        aria-label="Filter indoor air hacks by room"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0"
      >
        {ROOM_FILTERS.map((room, index) => {
          const Icon = room.icon;
          const active = selectedRoom === room.id;
          const count =
            room.id === "All"
              ? hacks.length
              : hacks.filter((h) => h.room === room.id).length;
          return (
            <button
              key={room.id}
              ref={(el) => {
                roomTabRefs.current[index] = el;
              }}
              id={`iaq-room-tab-${room.id.toLowerCase().replace(/\s+/g, "-")}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="iaq-hacks-tabpanel"
              tabIndex={active ? 0 : -1}
              onClick={() => onSelectRoom(room.id)}
              onKeyDown={(e) => handleRoomKeyDown(e, index)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{room.label}</span>
              <span
                className={`font-mono text-[10px] ${
                  active ? "text-slate-200" : "text-slate-600"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto">
        {DIFFICULTY_FILTERS.map((diff) => {
          const active = selectedDifficulty === diff;
          return (
            <button
              key={diff}
              type="button"
              onClick={() => onSelectDifficulty(diff)}
              className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-400"
              }`}
            >
              {diff}
            </button>
          );
        })}
      </div>
    </div>
  );
}
