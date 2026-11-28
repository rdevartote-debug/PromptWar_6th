"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HourlyAqiPoint, LockdownZone } from "@/lib/types";

interface HourlySmogAreaChartProps {
  hourlyTrend: HourlyAqiPoint[];
  accentHex: string;
  bestStart: string;
  bestEnd: string;
  lockdownZones: LockdownZone[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: HourlyAqiPoint }>;
  bestStart: string;
  bestEnd: string;
  lockdownZones: LockdownZone[];
}

function Pm25ChartTooltip({
  active,
  payload,
  bestStart,
  bestEnd,
  lockdownZones,
}: CustomTooltipProps) {
  const firstItem = payload?.[0];
  if (!active || !firstItem) return null;
  const pt = firstItem.payload;

  const isVent = pt.hour >= bestStart && pt.hour <= bestEnd;
  const isLockdown = lockdownZones.some(
    (z) => pt.hour >= z.startHour && pt.hour <= z.endHour
  );

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-lg text-xs">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-1.5 mb-1.5">
        <span className="font-mono font-semibold tabular-nums text-slate-900">
          {pt.hour}
        </span>
        {isVent ? (
          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
            Best Time to Air Out
          </span>
        ) : isLockdown ? (
          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
            Stay Indoors
          </span>
        ) : (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
            Changing
          </span>
        )}
      </div>
      <div className="space-y-0.5 text-slate-700">
        <p>
          PM2.5:{" "}
          <strong className="font-mono tabular-nums text-slate-900">
            {pt.pm25} µg/m³
          </strong>
        </p>
        <p>
          AQI:{" "}
          <strong className="font-mono tabular-nums text-slate-900">
            {pt.aqi}
          </strong>
          {pt.windKmh !== undefined && (
            <span className="text-slate-500 font-mono tabular-nums">
              {" "}
              · Wind {pt.windKmh} km/h
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

/**
 * Dynamically loaded Recharts area chart showing 24-hour PM2.5 trend,
 * safe ventilation window, and stay-indoors peak smog zones.
 */
export function HourlySmogAreaChart({
  hourlyTrend,
  accentHex,
  bestStart,
  bestEnd,
  lockdownZones,
}: HourlySmogAreaChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={hourlyTrend}
        margin={{ top: 26, right: 14, left: -10, bottom: 4 }}
      >
        <defs>
          <linearGradient id="pm25Fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={accentHex} stopOpacity={0.25} />
            <stop offset="95%" stopColor={accentHex} stopOpacity={0.03} />
          </linearGradient>
        </defs>
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="#E2E8F0"
          vertical={false}
        />
        <XAxis
          dataKey="hour"
          interval={3}
          tick={{ fontSize: 11, fill: "#64748B" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.18)]}
          tick={{ fontSize: 11, fill: "#64748B" }}
          axisLine={false}
          tickLine={false}
          width={40}
        />

        <ReferenceArea
          x1={bestStart}
          x2={bestEnd}
          fill="#10B981"
          fillOpacity={0.14}
          stroke="#10B981"
          strokeOpacity={0.35}
          strokeDasharray="3 3"
          label={{
            value: "Open Windows",
            position: "insideTop",
            fill: "#047857",
            fontSize: 10,
            fontWeight: 600,
          }}
        />

        {lockdownZones.map((zone, idx) => (
          <ReferenceArea
            key={`${zone.startHour}-${zone.endHour}-${idx}`}
            x1={zone.startHour}
            x2={zone.endHour}
            fill="#E11D48"
            fillOpacity={0.11}
            stroke="#E11D48"
            strokeOpacity={0.3}
            strokeDasharray="3 3"
            label={{
              value: "Stay Indoors",
              position: "insideTop",
              fill: "#BE123C",
              fontSize: 10,
              fontWeight: 600,
            }}
          />
        ))}

        <Tooltip
          content={
            <Pm25ChartTooltip
              bestStart={bestStart}
              bestEnd={bestEnd}
              lockdownZones={lockdownZones}
            />
          }
        />

        <Area
          type="monotone"
          dataKey="pm25"
          name="PM2.5 (µg/m³)"
          stroke={accentHex}
          strokeWidth={2.25}
          fill="url(#pm25Fill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
