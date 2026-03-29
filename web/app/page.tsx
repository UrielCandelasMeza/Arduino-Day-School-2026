"use client";

import Link from "next/link";
import Dashboard from "@/components/Dashboard";

export default function HomePage() {
  // Change this topic to match your ESP32's publish topic
  const MQTT_TOPIC = process.env.NEXT_PUBLIC_MQTT_TOPIC ?? "esp32/telemetry";

  return (
    <main className="min-h-screen bg-white text-slate-800">
      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-sm sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-sky-400 to-green-400 flex items-center justify-center text-sm font-bold">
              E
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-800">
                ESP32 · Arduino Day
              </h1>
              <p className="text-[11px] text-slate-400 leading-none">
                Monitor de sensores en tiempo real
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="hidden sm:block">Tópico:</span>
            <code className="rounded bg-sky-50 border border-sky-200 px-2 py-1 text-sky-600 text-[11px]">
              {MQTT_TOPIC}
            </code>
            <Link
              href="/historial"
              className="ml-2 rounded-full border border-slate-200 px-3 py-1 text-slate-600 hover:border-sky-300 hover:text-sky-600 transition-all text-[12px] font-medium"
            >
              Historial
            </Link>
          </div>
        </div>
      </header>

      {/* ── Body ───────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
        {/* Section title */}
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Panel de control</h2>
          <p className="text-slate-500 text-sm mt-1">
            Visualización en tiempo real de temperatura, pulso y oxigenación
            recibidos desde el ESP32 vía MQTT.
          </p>
        </div>

        {/* Dashboard with 3 charts */}
        <Dashboard topic={MQTT_TOPIC} maxPoints={40} />
      </div>
    </main>
  );
}
