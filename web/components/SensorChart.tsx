"use client";

import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";

// ApexCharts must be loaded client-side only
const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

// ─── Types ────────────────────────────────────────────────────────────────────

export type SensorType = "temperatura" | "pulso" | "oxigenacion";

export interface SensorDataPoint {
  timestamp: number; // Unix ms
  value: number;
}

interface SensorChartProps {
  type: SensorType;
  data: SensorDataPoint[];
  /** Override the latest reading shown in the card header */
  latestValue?: number;
}

// ─── Per-type config ──────────────────────────────────────────────────────────

const CONFIG: Record<
  SensorType,
  { label: string; unit: string; color: string; icon: string }
> = {
  temperatura: {
    label: "Temperatura",
    unit: "°C",
    color: "#38BDF8",
    icon: "🌡️",
  },
  pulso: {
    label: "Pulso",
    unit: "bpm",
    color: "#4ADE80",
    icon: "❤️",
  },
  oxigenacion: {
    label: "Oxigenación",
    unit: "%SpO₂",
    color: "#1D4ED8", // Deep blue
    icon: "💨",
  },
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function SensorChart({ type, data, latestValue }: SensorChartProps) {
  const { label, unit, color, icon } = CONFIG[type];

  const latest =
    latestValue !== undefined
      ? latestValue
      : data.length > 0
      ? data[data.length - 1].value
      : null;

  const series = [
    {
      name: label,
      data: data.map((d) => ({ x: d.timestamp, y: d.value })),
    },
  ];

  const options: ApexOptions = {
    chart: {
      type: "area",
      background: "transparent",
      toolbar: { show: false },
      animations: {
        enabled: true,
        dynamicAnimation: {
          enabled: true,
          speed: 400,
        }
      },
      zoom: { enabled: false },
    },
    stroke: {
      curve: "smooth",
      width: 2,
    },
    fill: {
      type: "gradient",
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.35,
        opacityTo: 0.02,
        stops: [0, 95, 100],
      },
    },
    colors: [color],
    xaxis: {
      type: "datetime",
      labels: {
        style: { colors: "#64748b", fontSize: "11px" },
        datetimeUTC: false,
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      labels: {
        style: { colors: "#64748b", fontSize: "11px" },
        formatter: (val) => `${val.toFixed(1)}${unit}`,
      },
    },
    grid: {
      borderColor: "rgba(0,0,0,0.06)",
      strokeDashArray: 4,
    },
    tooltip: {
      theme: "light" as const,
      x: { format: "HH:mm:ss" },
      y: { formatter: (val) => `${val.toFixed(2)} ${unit}` },
    },
    dataLabels: { enabled: false },
    legend: { show: false },
  };

  return (
    <div
      className="relative rounded-2xl border border-slate-100 p-5 flex flex-col gap-3"
      style={{ background: "#ffffff", boxShadow: "0 2px 16px 0 rgba(56,189,248,0.07), 0 1px 4px 0 rgba(0,0,0,0.06)" }}
    >
      {/* Card header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{icon}</span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color }}>
              {label}
            </p>
            <p className="text-[11px] text-slate-400">{unit}</p>
          </div>
        </div>

        {/* Latest reading badge */}
        <div
          className="rounded-xl px-4 py-1.5 text-lg font-bold"
          style={{
            background: `${color}18`,
            color,
            border: `1px solid ${color}40`,
          }}
        >
          {latest !== null ? `${latest.toFixed(1)}` : "—"}
          <span className="text-xs font-normal ml-1 opacity-70">{unit}</span>
        </div>
      </div>

      {/* Chart */}
      <div className="w-full" style={{ minHeight: 160 }}>
        {data.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-slate-500 text-sm">
            Esperando datos del ESP32…
          </div>
        ) : (
          <Chart
            type="area"
            series={series}
            options={options}
            height={160}
            width="100%"
          />
        )}
      </div>
    </div>
  );
}
