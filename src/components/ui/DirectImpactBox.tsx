"use client";

interface DirectImpactBoxProps {
  id: string;
  heading?: string;
  personalHealthLabel: string;
  personalHealthText: string;
  environmentalText: string;
  variant?: "emerald" | "slate";
  badges?: React.ReactNode;
}

/**
 * Shared "Direct Impact" breakdown box displaying personal health and
 * environmental benefits with optional metric badges.
 */
export function DirectImpactBox({
  id,
  heading = "Direct Impact",
  personalHealthLabel,
  personalHealthText,
  environmentalText,
  variant = "slate",
  badges,
}: DirectImpactBoxProps) {
  const containerClass =
    variant === "emerald"
      ? "border-emerald-200/80 bg-emerald-50/50"
      : "border-slate-200/80 bg-slate-50/80";

  return (
    <div
      id={id}
      className={`rounded-lg border px-3 py-2.5 text-[11px] space-y-1.5 leading-relaxed ${containerClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="inline-flex items-center rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-700">
          {heading}
        </span>
        {badges}
      </div>
      <p className="text-slate-700">
        <strong className="text-slate-900">{personalHealthLabel}:</strong>{" "}
        {personalHealthText}
      </p>
      <p className="text-slate-600">
        <strong className="text-emerald-800">Environmental Impact:</strong>{" "}
        {environmentalText}
      </p>
    </div>
  );
}
