"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
} from "lucide-react";
import { MYTH_VS_FACT_ITEMS } from "@/lib/constants";

export function MythVsFactCard() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 shrink-0">
            <HelpCircle className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Common Smog Myths vs. Facts
            </h2>
            <p className="text-xs text-slate-500">
              Quick truth check on houseplants, cloth masks, incense, and morning windows
            </p>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 text-slate-500 transition-transform duration-200 shrink-0 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-slate-200"
          >
            <div className="grid gap-3 p-5 sm:grid-cols-2 bg-slate-50/40">
              {MYTH_VS_FACT_ITEMS.map((item) => (
                <div
                  key={item.myth}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 text-rose-600 shrink-0" />
                    <p className="text-xs font-semibold text-slate-900">
                      Myth: {item.myth}
                    </p>
                  </div>
                  <div className="flex items-start gap-2 pt-1 border-t border-slate-100">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <p className="text-xs text-slate-600 leading-relaxed">
                      <strong className="text-emerald-800">Fact:</strong>{" "}
                      {item.fact}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
