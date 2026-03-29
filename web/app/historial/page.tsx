"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import {
  fetchReadingsPage,
  Reading,
  HistoryPage,
} from "@/lib/readingsService";
import { QueryDocumentSnapshot, DocumentData } from "firebase/firestore";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(r: Reading): string {
  if (!r.createdAt) return "—";
  try {
    return r.createdAt.toDate().toLocaleString("es-MX", {
      dateStyle: "short",
      timeStyle: "medium",
    });
  } catch {
    return "—";
  }
}

function statusBadge(status: string) {
  const active = status === "active";
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
        active
          ? "bg-green-100 text-green-700"
          : "bg-slate-100 text-slate-500"
      }`}
    >
      {active ? "Activo" : "Sin dedo"}
    </span>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 20;

export default function HistorialPage() {
  const [rows, setRows] = useState<Reading[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const lastDocRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);

  // Initial load
  useEffect(() => {
    fetchReadingsPage(PAGE_SIZE).then(({ readings, lastDoc }: HistoryPage) => {
      setRows(readings);
      lastDocRef.current = lastDoc;
      setHasMore(readings.length === PAGE_SIZE);
      setLoading(false);
    });
  }, []);

  // Load more
  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const { readings, lastDoc } = await fetchReadingsPage(
      PAGE_SIZE,
      lastDocRef.current
    );
    setRows((prev) => [...prev, ...readings]);
    lastDocRef.current = lastDoc;
    setHasMore(readings.length === PAGE_SIZE);
    setLoadingMore(false);
  }, [loadingMore, hasMore]);

  return (
    <main className="min-h-screen bg-white text-slate-800">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-sm sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="h-8 w-8 rounded-lg bg-gradient-to-br from-sky-400 to-green-400 flex items-center justify-center text-sm font-bold text-white"
            >
              E
            </Link>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-800">
                Historial de lecturas
              </h1>
              <p className="text-[11px] text-slate-400 leading-none">
                Datos históricos guardados en Firebase
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="text-sm text-sky-600 hover:text-sky-700 font-medium transition-colors"
          >
            ← Volver al panel
          </Link>
        </div>
      </header>

      {/* Body */}
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
        {/* Summary bar */}
        <div className="flex items-center justify-between">
          <p className="text-slate-500 text-sm">
            Mostrando <span className="font-semibold text-slate-700">{rows.length}</span> lecturas
          </p>
        </div>

        {/* Table */}
        <div className="rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left border-b border-slate-100">
                <th className="px-4 py-3 font-semibold text-slate-500 uppercase tracking-wider text-xs">Fecha y hora</th>
                <th className="px-4 py-3 font-semibold text-sky-500 uppercase tracking-wider text-xs">🌡️ Temp</th>
                <th className="px-4 py-3 font-semibold text-green-500 uppercase tracking-wider text-xs">❤️ BPM</th>
                <th className="px-4 py-3 font-semibold text-blue-600 uppercase tracking-wider text-xs">💨 SpO₂</th>
                <th className="px-4 py-3 font-semibold text-slate-500 uppercase tracking-wider text-xs">Estado</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                // Skeleton rows
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-slate-50 animate-pulse">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-slate-100 rounded w-3/4" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                    No hay lecturas guardadas aún. Conecta el ESP32 para empezar.
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr
                    key={i}
                    className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors"
                  >
                    <td className="px-4 py-3 text-slate-500 text-xs font-mono">
                      {formatDate(r)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-sky-600">
                      {r.temp?.toFixed(1) ?? "—"} <span className="text-xs font-normal text-slate-400">°C</span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-green-600">
                      {r.bpm ?? "—"} <span className="text-xs font-normal text-slate-400">bpm</span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-blue-700">
                      {r.spo2 ?? "—"} <span className="text-xs font-normal text-slate-400">%</span>
                    </td>
                    <td className="px-4 py-3">{statusBadge(r.status)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Load more */}
        {hasMore && !loading && (
          <div className="flex justify-center">
            <button
              onClick={loadMore}
              disabled={loadingMore}
              className="rounded-full border border-slate-200 px-6 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:border-sky-300 hover:text-sky-600 transition-all disabled:opacity-50"
            >
              {loadingMore ? "Cargando…" : "Cargar más"}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
