# ESP32 Arduino Day School — Dashboard Web

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js"/>
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/Bun-000000?style=for-the-badge&logo=bun&logoColor=white" alt="Bun"/>
  <img src="https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase"/>
  <img src="https://img.shields.io/badge/MQTT-660066?style=for-the-badge&logo=mqtt&logoColor=white" alt="MQTT"/>
  <img src="https://img.shields.io/badge/HiveMQ-F5A623?style=for-the-badge&logo=hivemq&logoColor=white" alt="HiveMQ"/>
  <img src="https://img.shields.io/badge/ApexCharts-00B4FF?style=for-the-badge&logo=apachecharts&logoColor=white" alt="ApexCharts"/>
</p>

Dashboard en tiempo real para visualizar datos de sensores (temperatura, pulso y oxigenación) transmitidos desde un ESP32 vía MQTT. Construido con **Next.js**, **Firebase** y **ApexCharts**.

---

## Tecnologías principales

| Capa | Tecnología |
|---|---|
| Framework | Next.js (App Router) |
| Runtime / Package manager | Bun |
| Protocolo IoT | MQTT sobre WebSocket (HiveMQ Cloud) |
| Backend / Auth | Firebase (Firestore + Authentication) |
| Gráficas | ApexCharts |
| Lenguaje | TypeScript |

---

## Capturas de pantalla

<p align="center">
  <img src="../screenshots/Dashboard.jpeg" alt="Dashboard" width="100%"/>
</p>

<p align="center">
  <img src="../screenshots/History.jpeg" alt="Historial" width="100%"/>
</p>

---

## Requisitos previos

- [Bun](https://bun.sh) ≥ 1.0
- Una cuenta en [HiveMQ Cloud](https://www.hivemq.com/mqtt-cloud-broker/) con un clúster activo
- Un proyecto de Firebase con Firestore y Authentication habilitados

---

## Instalación

```bash
# 1. Clona el repositorio
git clone <url-del-repositorio>
cd web

# 2. Instala dependencias
bun install

# 3. Configura las variables de entorno
cp .env.example .env.local
# Edita .env.local con tus credenciales reales
```

---

## Variables de entorno

Copia `.env.example` a `.env.local` y rellena cada valor:

```env
# ─── MQTT (HiveMQ Cloud) ───────────────────────────────────────────────────────
NEXT_PUBLIC_HIVEMQ_HOST=your-cluster-id.s1.eu.hivemq.cloud
NEXT_PUBLIC_HIVEMQ_PORT=8884
NEXT_PUBLIC_HIVEMQ_USERNAME=your_hivemq_username
NEXT_PUBLIC_HIVEMQ_PASSWORD=your_hivemq_password

# ─── Firebase ──────────────────────────────────────────────────────────────────
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project-id.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_firebase_app_id
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=G-XXXXXXXXXX
```

> **Importante:** nunca subas `.env.local` al repositorio. Está incluido en `.gitignore` por defecto.

---

## Conexión MQTT

El dashboard se conecta al broker usando **MQTT sobre WebSocket seguro (WSS, puerto 8884)**.

### Cómo obtener las credenciales de HiveMQ Cloud

1. Inicia sesión en [HiveMQ Cloud Console](https://console.hivemq.cloud/).
2. Crea un clúster (o usa uno existente).
3. En la sección **Credentials**, crea un usuario con contraseña.
4. Copia el **hostname** del clúster (ej. `xxxx.s1.eu.hivemq.cloud`).
5. Pega los valores en `.env.local`.

### Tópicos MQTT utilizados

| Tópico | Descripción |
|---|---|
| `esp32/temperatura` | Lecturas de temperatura (°C) |
| `esp32/pulso` | Lecturas de pulso cardiaco (bpm) |
| `esp32/oxigenacion` | Lecturas de saturación de oxígeno (%) |
| `esp32/alert` | Canal de alertas hacia el ESP32 |

### Formato del payload

Los mensajes llegan como JSON:

```json
{ "value": 36.5 }
```

El canal de alertas publica:

```json
{ "alert": true }
```

---

## Configuración de Firebase

1. Ve a [Firebase Console](https://console.firebase.google.com/) y crea un proyecto.
2. Activa **Firestore Database** en modo producción.
3. Activa **Authentication** → proveedor de correo/contraseña.
4. En **Configuración del proyecto → Tus apps → Web**, copia las credenciales y pégalas en `.env.local`.

---

## Ejecutar en desarrollo

```bash
bun dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

---

## Scripts disponibles

| Comando | Descripción |
|---|---|
| `bun dev` | Inicia el servidor de desarrollo |
| `bun run build` | Genera el bundle de producción |
| `bun start` | Inicia el servidor en modo producción |
| `bun run lint` | Ejecuta ESLint |
