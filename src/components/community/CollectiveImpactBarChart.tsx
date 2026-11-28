"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CollectiveImpactChartPoint } from "@/lib/types";

interface CollectiveImpactBarChartProps {
  chartSeries: CollectiveImpactChartPoint[];
  accentHex: string;
}

/**
 * Dynamically loaded Recharts bar chart comparing collective neighborhood impact tiers.
 */
export function CollectiveImpactBarChart({
  chartSeries,
  accentHex,
}: CollectiveImpactBarChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={chartSeries}
        margin={{ top: 16, right: 12, left: -8, bottom: 4 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="#E2E8F0"
          vertical={false}
        />
        <XAxis
          dataKey="tier"
          interval={0}
          tick={{ fontSize: 10.5, fill: "#475569" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "#64748B" }}
          axisLine={false}
          tickLine={false}
          width={38}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "#FFFFFF",
            borderColor: "#E2E8F0",
            borderRadius: "8px",
            fontSize: "12px",
          }}
        />
        <Legend wrapperStyle={{ fontSize: "11px" }} />
        <Bar
          dataKey="pm25KgWeek"
          name="Tailpipe PM2.5 Cut (kg/wk)"
          radius={[6, 6, 0, 0]}
        >
          {chartSeries.map((entry) => (
            <Cell
              key={`pm-${entry.tier}`}
              fill={entry.isSelected ? accentHex : "#94A3B8"}
            />
          ))}
        </Bar>
        <Bar
          dataKey="co2TonsWeek"
          name="CO₂ Avoided (tons/wk)"
          radius={[6, 6, 0, 0]}
        >
          {chartSeries.map((entry) => (
            <Cell
              key={`co2-${entry.tier}`}
              fill={entry.isSelected ? "#059669" : "#CBD5E1"}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
