# ESP32 Arduino Day School — Firmware ESP32

<p align="center">
  <img src="https://img.shields.io/badge/Arduino-00979D?style=for-the-badge&logo=arduino&logoColor=white" alt="Arduino"/>
  <img src="https://img.shields.io/badge/ESP32-E7352C?style=for-the-badge&logo=espressif&logoColor=white" alt="ESP32"/>
  <img src="https://img.shields.io/badge/MQTT-660066?style=for-the-badge&logo=mqtt&logoColor=white" alt="MQTT"/>
  <img src="https://img.shields.io/badge/HiveMQ-F5A623?style=for-the-badge" alt="HiveMQ"/>
</p>

Firmware para ESP32 que lee temperatura corporal, frecuencia cardíaca y saturación de oxígeno (SpO₂), aplica filtros de señal y publica los datos vía **MQTT sobre TLS** a un broker HiveMQ Cloud.

---

## Hardware requerido

| Componente | Descripción |
|---|---|
| ESP32 (cualquier variante) | Microcontrolador principal |
| **MAX30102** | Sensor de pulso cardíaco y SpO₂ (I²C) |
| **DS18B20** | Sensor de temperatura digital (1-Wire) |
| Resistencia 4.7 kΩ | Pull-up para línea DATA del DS18B20 |
| Pulsador / botón momentáneo | Disparo manual de telemetría |

---

## Mapa de pines

| Pin ESP32 | Señal | Componente | Notas |
|:---:|---|---|---|
| **GPIO 32** | DATA (1-Wire) | DS18B20 | Resistencia pull-up 4.7 kΩ a 3.3 V |
| **GPIO 33** | BUTTON | Pulsador | `INPUT_PULLUP` interno, activo en LOW |
| **GPIO 21** | SDA (I²C) | MAX30102 | Línea de datos I²C (Wire por defecto) |
| **GPIO 22** | SCL (I²C) | MAX30102 | Línea de reloj I²C (Wire por defecto) |
| **3.3 V** | VCC | MAX30102 / DS18B20 | Alimentación sensores |
| **GND** | GND | MAX30102 / DS18B20 / Pulsador | Tierra común |

> **Nota:** El MAX30102 soporta hasta 400 kHz en modo I²C Fast (`I2C_SPEED_FAST`).

---

## Diagrama de conexión (resumen)

```
ESP32          DS18B20
GPIO 32 ───────── DATA ──┬── 4.7kΩ ── 3.3V
                          └── GND

ESP32          MAX30102
GPIO 21 (SDA) ── SDA
GPIO 22 (SCL) ── SCL
3.3V          ── VCC
GND           ── GND

ESP32          Botón
GPIO 33 ───────── Pin1
GND            ── Pin2
```

---

## Librerías requeridas

Instala desde el **Arduino Library Manager** o desde el gestor de plataformas de PlatformIO:

| Librería | Versión recomendada | Propósito |
|---|:---:|---|
| `OneWire` | ≥ 2.3 | Protocolo 1-Wire para DS18B20 |
| `DallasTemperature` | ≥ 3.9 | Driver de alto nivel para DS18B20 |
| `MAX30102` (Sparkfun) | ≥ 1.1 | Driver para MAX30102 + algoritmo SpO₂/HR |
| `ArduinoJson` | ≥ 6.x | Serialización/deserialización de payloads JSON |
| `PubSubClient` | ≥ 2.8 | Cliente MQTT (con soporte TLS vía `WiFiClientSecure`) |
| `WiFi` *(built-in ESP32)* | — | Conectividad Wi-Fi |
| `WiFiClientSecure` *(built-in ESP32)* | — | TLS/SSL para la conexión MQTT |
| `Wire` *(built-in)* | — | Comunicación I²C |

> ⚠️ **Importante:** Define `MQTT_MAX_PACKET_SIZE 512` **antes** de incluir `PubSubClient.h`  
> para evitar el Error 5 de HiveMQ con TLS.

---

## Filtros de señal aplicados

### 1. Filtro EMA (Exponential Moving Average)

Suaviza las lecturas ruidosas de pulso y SpO₂ con ponderación exponencial.

```
α = 0.30   (EMA_ALPHA)

valor_suavizado = (α × nueva_lectura) + ((1 − α) × valor_anterior)
```

- **α = 0.30** → el 30 % es la lectura nueva y el 70 % es la historia acumulada.
- Se aplica a `BPM` y `SpO₂` de forma independiente.

### 2. Validación fisiológica (guardas de rango)

Antes de actualizar el EMA se verifica que la lectura sea fisiológicamente plausible:

| Métrica | Rango válido |
|---|---|
| Frecuencia cardíaca | 40 – 179 bpm |
| SpO₂ | 86 – 100 % |
| IR mínimo (dedo presente) | > 50 000 cuentas |

Si la señal IR es menor a 50 000 (no hay dedo), las métricas se resetean a `0`.

### 3. Corrección de temperatura corporal

La temperatura ambiental del DS18B20 se ajusta con dos constantes:

```
Temp_final = Temp_raw + CALIB_OFFSET + BODY_GRADIENT
            = Temp_raw + (−0.56)     + 0.80
            = Temp_raw + 0.24 °C
```

| Constante | Valor | Descripción |
|---|:---:|---|
| `CALIB_OFFSET` | −0.56 °C | Corrección de error sistemático del sensor |
| `BODY_GRADIENT` | +0.80 °C | Estimación de gradiente superficie → núcleo corporal |

### 4. Ventana deslizante del MAX30102 (Sliding Window)

El algoritmo de Maxim requiere un buffer de **100 muestras**. En cada ciclo `loop()`:

1. Las últimas 75 muestras se desplazan al inicio del buffer.
2. Se capturan **25 muestras nuevas** para completar las 100.
3. Se invoca `maxim_heart_rate_and_oxygen_saturation()` con el buffer completo.

Esto permite cálculos continuos sin reiniciar la ventana desde cero.

---

## Configuración del MAX30102

```cpp
particleSensor.setup(0x1F, 1, 2, 400, 411, 4096);
//                   LED Bright | Avg | Mode | Rate | PW   | ADC Range
```

| Parámetro | Valor | Descripción |
|---|:---:|---|
| LED Brightness | `0x1F` (31/255) | Intensidad de los LEDs rojo e IR |
| Sample Averaging | `1` | Sin promediado de muestras |
| LED Mode | `2` | Modo Red + IR (para SpO₂) |
| Sample Rate | `400` Hz | Frecuencia de muestreo |
| Pulse Width | `411` µs | Ancho de pulso del LED |
| ADC Range | `4096` | Rango del ADC interno |

---

## MQTT

### Parámetros de conexión

| Parámetro | Valor |
|---|---|
| Broker | HiveMQ Cloud (TLS) |
| Puerto | **8883** (MQTTS — TLS nativo) |
| Client ID | `esp32-cliente-01` |
| TLS | `setInsecure()` (sin verificación de certificado raíz) |

### Tópicos

| Tópico | Dirección | Descripción |
|---|:---:|---|
| `esp32/telemetry` | ESP32 → Broker | Publica temperatura, BPM y SpO₂ |
| `app/commands` | Broker → ESP32 | Recibe comandos (ej. `{"minutes": 5}`) |

### Formato del payload publicado

```json
{
  "bpm":  72,
  "spo2": 98,
  "temp": 36.7,
  "status": "active"
}
```

`"status"` puede ser `"active"` (dedo detectado) o `"no_finger"`.

### Formato del payload recibido

```json
{ "minutes": 5 }
```

---

## Temporización

| Evento | Intervalo |
|---|---|
| Lectura de temperatura | Cada **2 000 ms** |
| Publicación MQTT automática | Cada **5 000 ms** |
| Publicación por botón | Inmediata (debounce 50 ms) |

---

## Configuración del archivo `secrets.h`

Crea (o edita) el archivo `secrets.h` en la misma carpeta que `esp32.ino`:

```cpp
#ifndef SECRETS_H
#define SECRETS_H

#define SECRET_SSID      "TU_SSID_WIFI"
#define SECRET_PASSWORD  "TU_PASSWORD_WIFI"
#define MQTT_SERVER      "xxxx.s1.eu.hivemq.cloud"
#define MQTT_USER        "tu_usuario_hivemq"
#define MQTT_PASSWORD    "tu_password_hivemq"

#endif
```

> 🔒 `secrets.h` está incluido en `.gitignore`. **Nunca lo subas al repositorio.**

---

## Cómo obtener credenciales HiveMQ Cloud

1. Regístrate en [HiveMQ Cloud Console](https://console.hivemq.cloud/).
2. Crea un clúster gratuito.
3. Ve a **Credentials** → crea un usuario con contraseña.
4. Copia el **hostname** del clúster (ej. `xxxx.s1.eu.hivemq.cloud`).
5. Pega los valores en `secrets.h`.

---

## Pasos para subir el firmware

1. Instala [Arduino IDE](https://www.arduino.cc/en/software) ≥ 2.x.
2. Agrega el soporte para ESP32:  
   **Archivo → Preferencias → URLs adicionales:**  
   `https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json`
3. Instala las librerías listadas en la sección [Librerías requeridas](#librerías-requeridas).
4. Edita `secrets.h` con tus credenciales.
5. Selecciona tu placa (**ESP32 Dev Module** o similar) y el puerto COM correcto.
6. Sube el sketch (`esp32.ino`).
7. Abre el **Monitor Serie** a `115200 baud` para verificar la conexión.

---

## Debug por Serial

Con el Monitor Serie abierto a `115200 baud` verás:

```
Conectando a: MI_RED
....
WiFi Conectado
Intentando conexión MQTT (SSL)...¡Conectado!
BPM: 74.3 | SpO2: 97.8 | Temp: 36.72
>> Trigger: Enviando telemetría al dashboard...
Datos enviados a Dashboard
```
