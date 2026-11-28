"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1']):not([disabled])",
].join(", ");

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  ).filter((el) => {
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden";
  });
}

/**
 * Traps Tab/Shift+Tab focus inside an open modal or drawer, handles Escape
 * dismissal, and restores focus to the triggering element when the dialog
 * closes.
 *
 * @param isOpen    Whether the dialog is currently open.
 * @param dialogRef Ref pointing to the dialog's root HTML element.
 * @param onClose   Callback invoked when Escape is pressed.
 */
export function useFocusTrap(
  isOpen: boolean,
  dialogRef: RefObject<HTMLElement | null>,
  onClose: () => void
): void {
  const triggerElementRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      triggerElementRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;

      const rafId = window.requestAnimationFrame(() => {
        const container = dialogRef.current;
        if (!container) return;
        const focusables = getFocusableElements(container);
        const firstTarget = focusables[0] ?? container;
        firstTarget.focus();
      });

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
          return;
        }

        if (event.key !== "Tab") return;

        const container = dialogRef.current;
        if (!container) return;

        const focusables = getFocusableElements(container);
        if (focusables.length === 0) {
          event.preventDefault();
          container.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;

        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !container.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !container.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      };

      document.addEventListener("keydown", handleKeyDown);
      return () => {
        window.cancelAnimationFrame(rafId);
        document.removeEventListener("keydown", handleKeyDown);
      };
    }

    if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      const previous = triggerElementRef.current;
      triggerElementRef.current = null;
      if (previous && document.contains(previous)) {
        window.requestAnimationFrame(() => previous.focus());
      }
    }

    return undefined;
  }, [dialogRef, isOpen, onClose]);
}
