"use client";

import { useEffect, useRef, useState } from "react";
import SensorChart, { SensorDataPoint } from "./SensorChart";
import {
  connectMQTT,
  subscribe,
  addMessageHandler,
  removeMessageHandler,
  disconnectMQTT,
  type MessageHandler,
} from "@/lib/mqttService";
import { saveReading, fetchLastReadings } from "@/lib/readingsService";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DashboardProps {
  /** MQTT topic that publishes JSON: { bpm, spo2, temp, status } */
  topic: string;
  /** Max data points visible in each chart (default: 40) */
  maxPoints?: number;
}

/** Shape published by the ESP32 */
interface ESP32Payload {
  bpm?: number;
  spo2?: number;
  temp?: number;
  status?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function appendPoint(
  prev: SensorDataPoint[],
  value: number,
  maxPoints: number
): SensorDataPoint[] {
  const next = [...prev, { timestamp: Date.now(), value }];
  return next.length > maxPoints ? next.slice(next.length - maxPoints) : next;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function Dashboard({ topic, maxPoints = 40 }: DashboardProps) {
  const [tempData, setTempData] = useState<SensorDataPoint[]>([]);
  const [bpmData, setBpmData] = useState<SensorDataPoint[]>([]);
  const [spo2Data, setSpo2Data] = useState<SensorDataPoint[]>([]); 
  const [connected, setConnected] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const handlerRef = useRef<MessageHandler | null>(null);

  // ── Load history from Firestore on mount ──────────────────────────────────
  useEffect(() => {
    fetchLastReadings(maxPoints).then((readings) => {
      if (readings.length > 0) {
        setTempData(
          readings
            .filter((r) => r.temp !== undefined)
            .map((r) => ({
              timestamp: r.createdAt
                ? r.createdAt.toMillis()
                : Date.now(),
              value: r.temp,
            }))
        );
        setBpmData(
          readings
            .filter((r) => r.bpm !== undefined)
            .map((r) => ({
              timestamp: r.createdAt
                ? r.createdAt.toMillis()
                : Date.now(),
              value: r.bpm,
            }))
        );
        setSpo2Data(
          readings
            .filter((r) => r.spo2 !== undefined)
            .map((r) => ({
              timestamp: r.createdAt
                ? r.createdAt.toMillis()
                : Date.now(),
              value: r.spo2,
            }))
        );
      }
      setLoadingHistory(false);
    });
  }, [maxPoints]);

  // ── MQTT connection + real-time updates ───────────────────────────────────
  useEffect(() => {
    const mqttClient = connectMQTT();

    mqttClient.on("connect", () => setConnected(true));
    mqttClient.on("offline", () => setConnected(false));
    mqttClient.on("error", () => setConnected(false));
    mqttClient.on("reconnect", () => setConnected(false));

    subscribe(topic);

    const handler: MessageHandler = (incomingTopic, payload) => {
      if (incomingTopic !== topic) return;

      try {
        const reading: ESP32Payload = JSON.parse(payload);

        // Update charts
        if (reading.temp !== undefined)
          setTempData((prev) => appendPoint(prev, reading.temp!, maxPoints));
        if (reading.bpm !== undefined)
          setBpmData((prev) => appendPoint(prev, reading.bpm!, maxPoints));
        if (reading.spo2 !== undefined)
          setSpo2Data((prev) => appendPoint(prev, reading.spo2!, maxPoints));

        // Persist to Firestore (only when all fields are present)
        if (
          reading.bpm !== undefined &&
          reading.spo2 !== undefined &&
          reading.temp !== undefined
        ) {
          saveReading({
            bpm: reading.bpm,
            spo2: reading.spo2,
            temp: reading.temp,
            status: reading.status ?? "unknown",
          });
        }
      } catch {
        // ignore non-JSON messages
      }
    };

    handlerRef.current = handler;
    addMessageHandler(handler);

    return () => {
      if (handlerRef.current) removeMessageHandler(handlerRef.current);
      disconnectMQTT();
    };
  }, [topic, maxPoints]);

  return (
    <div className="w-full space-y-6">
      {/* Status bar */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* MQTT status */}
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              connected ? "bg-green-400 animate-pulse" : "bg-amber-400 animate-pulse"
            }`}
          />
          <span className="text-sm text-slate-500">
            {connected ? "ESP32 conectado" : "Esperando ESP32…"}
          </span>
        </div>

        {/* Firestore status */}
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              loadingHistory ? "bg-sky-300 animate-pulse" : "bg-sky-500"
            }`}
          />
          <span className="text-sm text-slate-500">
            {loadingHistory ? "Cargando historial…" : "Historial cargado desde Firebase"}
          </span>
        </div>
      </div>

      {/* 3 charts grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <SensorChart type="temperatura" data={tempData} />
        <SensorChart type="pulso"       data={bpmData} />
        <SensorChart type="oxigenacion" data={spo2Data} />
      </div>
    </div>
  );
}
