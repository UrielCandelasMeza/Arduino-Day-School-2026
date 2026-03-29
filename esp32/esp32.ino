#include <Wire.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>

// Aumentar buffer para evitar Error 5 en HiveMQ con TLS
#define MQTT_MAX_PACKET_SIZE 512
#include <PubSubClient.h>

#include "MAX30105.h"
#include "spo2_algorithm.h"
#include "secrets.h"

// --- CONFIGURACIÓN HARDWARE ---
#define TEMPERATURE_PIN 32
#define MAX_SAMPLES 100
#define TEMP_INTERVAL 2000
#define MQTT_INTERVAL 5000 // Enviar a dashboard cada 5s

#define BUTTON_PIN 33

// --- PARÁMETROS FILTRADO ---
const float EMA_ALPHA = 0.3;
const float BODY_GRADIENT = 0.80;
const float CALIB_OFFSET = -0.56;

// --- CREDENCIALES ---
const char* ssid          = SECRET_SSID;
const char* password      = SECRET_PASSWORD;
const char* mqtt_server   = MQTT_SERVER;
const char* mqtt_user     = MQTT_USER;
const char* mqtt_password = MQTT_PASSWORD;
const int   mqtt_port     = 8883;
const char* client_id     = "esp32-cliente-01";
const char* receiver      = "app/commands";
const char* sender        = "esp32/telemetry";

// --- OBJETOS ---
MAX30105 particleSensor;
OneWire oneWire(TEMPERATURE_PIN);
DallasTemperature tempSensor(&oneWire);
WiFiClientSecure espClient;
PubSubClient client(espClient);

// --- VARIABLES GLOBALES ---
uint32_t irBuffer[MAX_SAMPLES];
uint32_t redBuffer[MAX_SAMPLES];
int32_t n_spo2, n_heart_rate;
int8_t validSPO2, validHeartRate;

float smoothedBPM = 0;
float smoothedSpO2 = 0;
float currentTemp = 0;
unsigned long lastTempMillis = 0;
unsigned long lastMqttMillis = 0;

int msToOpen = 120000;

// --- FUNCIONES MQTT ---
void setupWifi() {
  Serial.print("Conectando a: "); Serial.println(ssid);
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi Conectado");
}

void callback(char* topic, byte* payload, unsigned int length) {
  StaticJsonDocument<200> doc;
  DeserializationError error = deserializeJson(doc, payload, length);
  if (error) return;

  if (doc.containsKey("minutes")) {
    msToOpen = doc["minutes"];
  }
}

void reconnect() {
  while (!client.connected()) {
    Serial.print("Intentando conexión MQTT (SSL)...");
    if (client.connect(client_id, mqtt_user, mqtt_password)) {
      Serial.println("¡Conectado!");
      client.subscribe(receiver);
    } else {
      Serial.print("Falló, rc=");
      Serial.print(client.state());
      Serial.println(" reintentando en 5s");
      delay(5000);
    }
  }
}

void sendTelemetry() {
  StaticJsonDocument<256> doc;
  doc["bpm"] = (int)smoothedBPM;
  doc["spo2"] = (int)smoothedSpO2;
  doc["temp"] = currentTemp;
  doc["status"] = (smoothedBPM > 0) ? "active" : "no_finger";

  char buffer[256];
  serializeJson(doc, buffer);
  client.publish(sender, buffer);
  Serial.println("Datos enviados a Dashboard");
}

// --- LÓGICA SENSORES ---
void updateTemperature() {
  float raw = tempSensor.getTempCByIndex(0);
  if (raw != DEVICE_DISCONNECTED_C) {
    currentTemp = raw + CALIB_OFFSET + BODY_GRADIENT;
  }
  tempSensor.requestTemperatures();
}

void processMetrics(int32_t hr, int8_t hr_v, int32_t ox, int8_t ox_v) {
  if (particleSensor.getIR() < 50000) {
    smoothedBPM = 0;
    smoothedSpO2 = 0;
    return;
  }

  if (hr_v && hr > 40 && hr < 180) {
    smoothedBPM = (smoothedBPM == 0) ? hr : (EMA_ALPHA * hr) + ((1.0 - EMA_ALPHA) * smoothedBPM);
  }

  if (ox_v && ox > 85 && ox <= 100) {
    smoothedSpO2 = (smoothedSpO2 == 0) ? ox : (EMA_ALPHA * ox) + ((1.0 - EMA_ALPHA) * smoothedSpO2);
  }
}


bool lastButtonState = HIGH;
void setup() {
  Serial.begin(115200);
  
  setupWifi();
  espClient.setInsecure(); // Necesario para HiveMQ Cloud si no usas certificado raíz
  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(callback);

  pinMode(BUTTON_PIN, INPUT_PULLUP);

  if (!particleSensor.begin(Wire, I2C_SPEED_FAST)) {
    Serial.println("MAX30105 no detectado.");
    while (1);
  }

  particleSensor.setup(0x1F, 1, 2, 400, 411, 4096);
  tempSensor.begin();
  tempSensor.setWaitForConversion(false);
  tempSensor.requestTemperatures();

  // Llenado inicial
  for (byte i = 0; i < MAX_SAMPLES; i++) {
    while (!particleSensor.available()) particleSensor.check();
    redBuffer[i] = particleSensor.getRed();
    irBuffer[i] = particleSensor.getIR();
    particleSensor.nextSample();
  }
}

void loop() {
  // 1. Mantener conexión MQTT activa
  if (!client.connected()) {
    reconnect();
  }
  client.loop();

  // 2. Gestión del Buffer del MAX30105 (Ventana deslizante de 25 muestras)
  // Desplazamos las 75 muestras anteriores a la izquierda
  for (byte i = 25; i < MAX_SAMPLES; i++) {
    redBuffer[i - 25] = redBuffer[i];
    irBuffer[i - 25] = irBuffer[i];
  }

  // Tomamos 25 muestras nuevas para completar las 100
  for (byte i = 75; i < MAX_SAMPLES; i++) {
    while (!particleSensor.available()) {
      particleSensor.check();
    }
    redBuffer[i] = particleSensor.getRed();
    irBuffer[i] = particleSensor.getIR();
    particleSensor.nextSample();
  }

  // 3. Cálculo de métricas (Algoritmo de Maxim)
  maxim_heart_rate_and_oxygen_saturation(irBuffer, MAX_SAMPLES, redBuffer, &n_spo2, &validSPO2, &n_heart_rate, &validHeartRate);
  
  // 4. Aplicar filtros EMA y validación fisiológica
  processMetrics(n_heart_rate, validHeartRate, n_spo2, validSPO2);

  // 5. Lectura asíncrona de temperatura (cada 2 segundos)
  if (millis() - lastTempMillis > TEMP_INTERVAL) {
    updateTemperature();
    lastTempMillis = millis();
  }

  // 6. Lógica de disparo por Botón (Pin 33)
  bool currentButtonState = digitalRead(BUTTON_PIN);
  
  // Detectar flanco de bajada (de 1 a 0 ya que es PULLUP)
  if (currentButtonState == LOW && lastButtonState == HIGH) {
    delay(50); // Debounce hardcoded pero efectivo para este caso
    if (digitalRead(BUTTON_PIN) == LOW) {
      Serial.println(">> Trigger: Enviando telemetría al dashboard...");
      sendTelemetry();
    }
  }
  lastButtonState = currentButtonState;

  // Debug local (opcional)
  Serial.printf("BPM: %.1f | SpO2: %.1f | Temp: %.2f\n", smoothedBPM, smoothedSpO2, currentTemp);
}