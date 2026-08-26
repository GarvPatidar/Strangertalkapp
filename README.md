# Stranger Talk

Stranger Talk is a production-ready web application that pairs anonymous users for real-time text chat, audio, and video conversations. The application features a clean backend architecture written in Go and a modern frontend styled with Tailwind CSS.

---

## Architecture Overview

```mermaid
graph TD
    ClientA[Client A - Browser] <-->|HTTP / WS| Backend[Backend: Go / Gin]
    ClientB[Client B - Browser] <-->|HTTP / WS| Backend
    Backend <-->|Auth / Rooms / Reports| DB[(PostgreSQL)]
    Backend <-->|Queue / PubSub| Redis[(Redis)]
```

For local development, both database (PostgreSQL) and caching (Redis) layers feature automatic in-memory fallbacks. If they are not running or configured, the application runs entirely in-memory.

---

## Folder Structure

```
stranger-talk/
├── backend/
│   ├── cmd/
│   │   └── server/
│   │       └── main.go           # Application entry point
│   ├── internal/
│   │   ├── config/               # Environment configuration loader
│   │   ├── handlers/             # Gin HTTP handlers
│   │   ├── matchmaking/          # In-memory and Redis-backed matchmaking
│   │   ├── middleware/           # CORS & Authentication middlewares
│   │   ├── models/               # Data entities
│   │   ├── repository/           # In-memory and PostgreSQL database layers
│   │   ├── rooms/                # Active room managers
│   │   └── websocket/            # WebSocket client and hub connections
│   ├── migrations/               # PostgreSQL DB initialization scripts
│   ├── go.mod
│   └── go.sum
├── frontend/
│   ├── src/
│   │   ├── components/           # Reusable layout interfaces
│   │   ├── context/              # AppContext (Auth, WS orchestration)
│   │   ├── hooks/                # useWebRTC audio/video call controls
│   │   ├── pages/                # Landing, Matching, Chat, Error pages
│   │   ├── types/                # Typescript structures
│   │   ├── App.tsx               # Main routing controller
│   │   ├── index.css             # Tailwind base styles
│   │   └── main.tsx              # React mounting root
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── tsconfig.json
│   └── vite.config.ts
└── README.md                     # Documentation
```

---

## Local Setup

The services run independently and communicate over localhost.

### 1. Start the Backend

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Start the server:
   ```bash
   go run cmd/server/main.go
   ```
The backend starts on port `8080` (HTTP and WebSocket endpoints). It automatically falls back to in-memory mode if PostgreSQL or Redis is not running.

### 2. Start the Frontend

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the Vite development server:
   ```bash
   npm run dev
   ```
Open the provided Vite dev server URL (typically `http://localhost:5173`) in your browser.

---

## Environment Variables

Copy `.env.example` in the backend root to `.env` to customize settings:

| Name | Default | Description |
|---|---|---|
| `PORT` | `8080` | Backend API port |
| `ALLOWED_ORIGINS` | `*` | Allowed CORS Origins |
| `SESSION_SECRET` | `super-secret...` | Cryptographic secret for session signature |
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_USER` | `postgres` | PostgreSQL user |
| `DB_PASSWORD` | `postgres` | PostgreSQL password |
| `DB_NAME` | `strangertalk` | PostgreSQL database name |
| `DB_SSLMODE` | `disable` | PostgreSQL SSL configuration |
| `REDIS_ADDR` | `localhost:6379` | Redis server address |
| `REDIS_PASSWORD` | *(empty)* | Redis server authentication password |
| `MATCHMAKER_TYPE` | `memory` | Matchmaker selector (`memory` or `redis`) |

---

## API Documentation

### 1. Anonymous Session Start
* **Endpoint:** `POST /api/session`
* **Description:** Initiates an anonymous profile and returns a session token.
* **Response (200 OK):**
  ```json
  {
    "token": "a1b2c3d4e5f6...",
    "user_id": "7890abcdef...",
    "expires_at": "2026-08-27T21:33:26Z"
  }
  ```

### 2. Report User
* **Endpoint:** `POST /api/report`
* **Headers:** `Authorization: Bearer <session_token>`
* **Payload:**
  ```json
  {
    "reported_id": "stranger_user_id_here",
    "reason": "offensive behaviour"
  }
  ```
* **Response (200 OK):** `{"message": "user reported successfully"}`

### 3. Block User
* **Endpoint:** `POST /api/block`
* **Headers:** `Authorization: Bearer <session_token>`
* **Payload:**
  ```json
  {
    "blocked_id": "stranger_user_id_here"
  }
  ```
* **Response (200 OK):** `{"message": "user blocked successfully"}`

### 4. Health Check
* **Endpoint:** `GET /api/health`
* **Response (200 OK):** `{"status": "healthy"}`

---

## WebSocket & WebRTC Flow

Connect to `/ws?token=<session_token>` using a WebSocket client.

### Client-to-Server WS Actions

* **Join Matching Queue:**
  ```json
  { "type": "join_queue" }
  ```
* **Leave Matching Queue:**
  ```json
  { "type": "leave_queue" }
  ```
* **Send Message:**
  ```json
  { "type": "send_message", "payload": { "text": "Hello stranger!" } }
  ```
* **Leave Current Chat Room:**
  ```json
  { "type": "leave_chat" }
  ```
* **Trigger Next Stranger Search:**
  ```json
  { "type": "next_stranger" }
  ```
* **Send WebRTC Signal:**
  ```json
  { "type": "rtc_signal", "payload": { "type": "offer|answer|candidate", ... } }
  ```

### Server-to-Client WS Events

* **Connection Status Verification:**
  ```json
  { "type": "connection_status", "payload": { "status": "connected", "user_id": "uid" } }
  ```
* **Matching State Updates:**
  ```json
  { "type": "match_status", "payload": { "status": "waiting|matched|idle", "room_id": "rid", "peer_id": "pid" } }
  ```
* **Chat Messages:**
  ```json
  { "type": "chat_message", "payload": { "text": "Hi!", "sender_id": "pid", "timestamp": "ISO..." } }
  ```
* **Partner Left Notice:**
  ```json
  { "type": "stranger_left" }
  ```
