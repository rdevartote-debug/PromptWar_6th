"use client";

import type { RefObject } from "react";
import { AnimatePresence, motion } from "framer-motion";

interface ModalShellProps {
  isOpen: boolean;
  dialogRef: RefObject<HTMLDivElement | null>;
  labelledBy: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Shared accessible modal shell with animated backdrop, focus-trap container,
 * and WCAG dialog semantics.
 */
export function ModalShell({
  isOpen,
  dialogRef,
  labelledBy,
  maxWidthClass = "max-w-2xl",
  onClose,
  children,
}: ModalShellProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
          />

          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            className={`relative z-10 flex max-h-[88vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl focus:outline-none`}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
