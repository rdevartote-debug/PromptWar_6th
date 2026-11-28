"use client";

export function RoutineSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading daily routine"
      className="space-y-6 animate-pulse"
    >
      <div className="rounded-xl border border-slate-200 bg-white p-5 border-l-4 border-l-slate-300 space-y-2.5">
        <div className="h-3 w-48 rounded bg-slate-200" />
        <div className="h-4 w-full rounded bg-slate-200" />
        <div className="h-4 w-4/5 rounded bg-slate-100" />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="h-4 w-52 rounded bg-slate-200" />
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={`skel-tl-${idx}`}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
            >
              <div className="flex justify-between">
                <div className="h-3.5 w-36 rounded bg-slate-200" />
                <div className="h-4 w-28 rounded-full bg-slate-200" />
              </div>
              <div className="h-3 w-3/4 rounded bg-slate-200" />
              <div className="h-3 w-5/6 rounded bg-slate-100" />
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3.5">
          <div className="h-4 w-48 rounded bg-slate-200" />
          {[0, 1, 2].map((idx) => (
            <div
              key={`skel-sw-${idx}`}
              className="rounded-xl border border-slate-200 p-4 space-y-2.5"
            >
              <div className="h-3 w-28 rounded bg-slate-200" />
              <div className="h-3.5 w-full rounded bg-slate-200" />
              <div className="h-3.5 w-5/6 rounded bg-slate-100" />
              <div className="h-8 w-full rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
