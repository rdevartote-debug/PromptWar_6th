"use client";

import { useCallback, useRef } from "react";

const KEY_TO_DELTA: Record<string, number> = {
  ArrowRight: 1,
  ArrowLeft: -1,
};

export interface TabKeyEvent {
  key: string;
  preventDefault: () => void;
}

/**
 * WAI-ARIA roving-tabindex keyboard handler for horizontal `role="tablist"`
 * controls supporting ArrowLeft, ArrowRight, Home, and End.
 */
export function useTablistKeyboard<T extends string>(
  items: ReadonlyArray<{ id: T }>,
  onSelect: (id: T) => void
) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const setTabRef = useCallback(
    (index: number) => (el: HTMLButtonElement | null) => {
      tabRefs.current[index] = el;
    },
    []
  );

  const handleKeyDown = useCallback(
    (event: TabKeyEvent, index: number) => {
      const count = items.length;
      if (count === 0) return;

      let nextIndex: number | null = null;
      const delta = KEY_TO_DELTA[event.key];
      if (delta !== undefined) {
        nextIndex = (index + delta + count) % count;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = count - 1;
      }

      if (nextIndex === null) return;
      event.preventDefault();
      const target = items[nextIndex];
      if (!target) return;
      onSelect(target.id);
      tabRefs.current[nextIndex]?.focus();
    },
    [items, onSelect]
  );

  return { setTabRef, handleKeyDown };
}
