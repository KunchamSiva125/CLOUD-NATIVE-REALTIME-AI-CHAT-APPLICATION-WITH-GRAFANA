# ChatMee — AI-Powered Real-Time Messaging, Collaboration & PWA Platform

ChatMee is a modern, secure, multilingual, AI-powered communication platform designed for both web browsers and installable Progressive Web Apps (PWA) across desktop and mobile devices.

---

## 🌟 Key Features

1. **Real-Time Communication**:
   - Direct & Group messaging with persistent MongoDB storage.
   - Low-latency WebSocket/STOMP event streaming.
   - Presence, typing indicators, read receipts, emoji reactions, threaded replies, pins, polls, edit & soft-delete.
   - Scheduled messages & reminders.

2. **Progressive Web App (PWA)**:
   - Standalone installable app on Chrome, Edge, Safari, iOS, and Android.
   - Offline app-shell loading with deliberate caching boundaries.
   - Reliable offline message outbox with `IndexedDB`, optimistic UI (`QUEUED_OFFLINE`, `SENDING`, `SENT`), and duplicate prevention.

3. **Enterprise Security & Privacy**:
   - AWS Cognito authentication (Email/Phone OTP, MFA, Social Login) + Local Dev Auth Provider.
   - Strict deny-by-default backend conversation authorization on REST and WebSocket subscription channels.
   - Private S3 attachments with short-lived presigned URLs and local storage adapter fallback.

4. **6 Core AI Capabilities (FastAPI & n8n Orchestration)**:
   - **Conversational AI with Isolated Memory**: Scoped per-user/conversation memory, strictly isolated from ordinary chat messages.
   - **Smart Replies**: 3 draft suggestions generated only from user-selected messages; never sent automatically.
   - **On-Demand Translation**: Multilingual support preserving original source text.
   - **Spam & Phishing Detection**: Content and link risk scoring (advisory warnings without destructive auto-deletion).
   - **Important-Message Detection**: Urgency estimation with user adjustments.
   - **Writing Assistant**: Tone rewrites (Professional, Casual, Concise, Friendly) and grammar corrections.

5. **Operational Monitoring & Observability**:
   - Spring Boot Actuator with Micrometer Prometheus metrics.
   - FastAPI `/metrics` exporter.
   - Pre-configured Grafana dashboards for API latencies, error distributions, and AI inference times.

---

## 📂 Architecture Overview

```
.
├── backend/                  # Spring Boot 3.3 Java Backend (Security, REST, STOMP, Mongo, S3)
├── frontend/                 # React 18 + Vite PWA (TypeScript, Glassmorphic UI, SW, Outbox)
├── ai-service/               # FastAPI Python Microservice (Pydantic schemas, 6 AI features)
├── n8n/                      # n8n Workflow JSON templates
├── monitoring/               # Prometheus and Grafana provisioning
├── docs/                     # Comprehensive architecture and API documentation
├── docker-compose.yml        # Multi-service local orchestrator
└── .env.example              # Environment variables template
```

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js 18+ (tested with v24.20)
- Java 17+ (tested with JDK 27)
- Python 3.10+ (tested with 3.11)
- Maven 3.8+
- (Optional) Docker & Docker Compose for containerized execution

### Step 1: Backend Setup (Spring Boot)
```bash
cd backend
mvn clean compile
mvn test
mvn spring-boot:run
```
Backend runs on `http://localhost:8080`.

### Step 2: AI Service Setup (FastAPI)
```bash
cd ai-service
py -m pip install -r requirements.txt
py -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
AI service runs on `http://localhost:8000` with Swagger docs at `http://localhost:8000/docs`.

### Step 3: Frontend PWA Setup (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

---

## 🧪 Running Tests
- **Frontend Tests**: `cd frontend && npm test`
- **Backend Tests**: `cd backend && mvn test`
- **AI Service Tests**: `cd ai-service && py -m pytest`

---

## 📜 Documentation Index
- [Raspberry Pi 4 Edge Deployment & Hardware Guide](file:///docs/RASPBERRY_PI_SETUP_GUIDE.md)
- [Render Cloud Deployment Guide](file:///docs/RENDER_DEPLOYMENT_GUIDE.md)
- [Admin Monitoring & Grafana Telemetry](file:///docs/admin-monitoring-setup.md)
- [Capstone Final Project Report](file:///docs/CAPSTONE_FINAL_PROJECT_REPORT.md)
- [Architecture & Boundaries](file:///docs/architecture.md)
- [REST API Specification](file:///docs/api.md)
- [WebSocket & STOMP Protocol](file:///docs/websocket-events.md)
- [PWA & Offline Strategy](file:///docs/pwa.md)
- [Project Status & Test Logs](file:///PROJECT_STATUS.md)
