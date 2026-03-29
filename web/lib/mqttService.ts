"use client";

import mqtt, { MqttClient, IClientOptions } from "mqtt";

// ── Types ──────────────────────────────────────────────────────────────────

export type MessageHandler = (topic: string, payload: string) => void;

// ── Singleton client ───────────────────────────────────────────────────────

let client: MqttClient | null = null;
const handlers: Set<MessageHandler> = new Set();

// ── Config from env ────────────────────────────────────────────────────────

const HOST = process.env.NEXT_PUBLIC_HIVEMQ_HOST!;
const PORT = Number(process.env.NEXT_PUBLIC_HIVEMQ_PORT ?? 8884);
const USERNAME = process.env.NEXT_PUBLIC_HIVEMQ_USERNAME!;
const PASSWORD = process.env.NEXT_PUBLIC_HIVEMQ_PASSWORD!;

const BROKER_URL = `wss://${HOST}:${PORT}/mqtt`;

// ── Connect ────────────────────────────────────────────────────────────────

export function connectMQTT(): MqttClient {
  if (client && client.connected) return client;

  const options: IClientOptions = {
    username: USERNAME,
    password: PASSWORD,
    clean: true,
    reconnectPeriod: 5000,
    connectTimeout: 10_000,
  };

  client = mqtt.connect(BROKER_URL, options);

  client.on("connect", () => {
    console.log("[MQTT] Connected to HiveMQ ✓");
  });

  client.on("reconnect", () => {
    console.log("[MQTT] Reconnecting…");
  });

  client.on("error", (err) => {
    console.error("[MQTT] Error:", err.message);
  });

  client.on("offline", () => {
    console.warn("[MQTT] Offline");
  });

  client.on("message", (topic: string, message: Buffer) => {
    const payload = message.toString();
    handlers.forEach((handler) => handler(topic, payload));
  });

  return client;
}

// ── Subscribe ──────────────────────────────────────────────────────────────

export function subscribe(topic: string): void {
  if (!client) throw new Error("[MQTT] Client not initialized. Call connectMQTT() first.");
  client.subscribe(topic, { qos: 1 }, (err) => {
    if (err) console.error("[MQTT] Subscribe error:", err.message);
    else console.log(`[MQTT] Subscribed to "${topic}"`);
  });
}

// ── Publish ────────────────────────────────────────────────────────────────

export function publish(topic: string, payload: string): void {
  if (!client) throw new Error("[MQTT] Client not initialized. Call connectMQTT() first.");
  client.publish(topic, payload, { qos: 1 }, (err) => {
    if (err) console.error("[MQTT] Publish error:", err.message);
  });
}

// ── Message listeners ──────────────────────────────────────────────────────

export function addMessageHandler(handler: MessageHandler): void {
  handlers.add(handler);
}

export function removeMessageHandler(handler: MessageHandler): void {
  handlers.delete(handler);
}

// ── Disconnect ─────────────────────────────────────────────────────────────

export function disconnectMQTT(): void {
  if (client) {
    client.end();
    client = null;
    handlers.clear();
    console.log("[MQTT] Disconnected");
  }
}

// ── Get raw client (for advanced use) ─────────────────────────────────────

export function getMQTTClient(): MqttClient | null {
  return client;
}