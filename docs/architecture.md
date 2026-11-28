# ChatMee — System Architecture & Boundaries

## 1. Overview
ChatMee is a real-time messaging, collaboration, and Progressive Web App (PWA) platform with isolated AI capabilities. It is designed to run in both cloud (AWS) and self-hosted/local developer environments.

```mermaid
flowchart TB
    subgraph Client ["Client Layer"]
        PWA["React 18 + Vite PWA (Desktop & Mobile)"]
        SW["Service Worker (Precache Shell & Offline Sync)"]
        IDB["IndexedDB Outbox Queue"]
        PWA --- SW
        PWA --- IDB
    end

    subgraph Security ["Security & Identity Gateway"]
        COG["AWS Cognito (OIDC / OAuth2 / MFA / OTP)"]
        DEV_AUTH["Local Dev JWT Issuer (Test Mode)"]
    end

    subgraph Backend ["Core Backend (Spring Boot 3.3.x)"]
        REST["REST API Controllers (/api/v1)"]
        WS["WebSocket / STOMP Broker"]
        AUTH_FILTERS["JWT & Token Validation Filters"]
        AUTHZ["Conversation Authorization Service"]
        S3_MGR["S3 Storage / Presigned URL Adapter"]
        METRICS["Actuator & Micrometer Prometheus Registry"]
    end

    subgraph Persistence ["Persistence Layer"]
        MONGO[("MongoDB Database")]
        S3[("Amazon S3 Bucket / Local Storage")]
    end

    subgraph AI ["AI Intelligence Layer"]
        N8N["n8n Workflow Engine"]
        FASTAPI["FastAPI Python Microservice"]
        MODELS["LLM & Translation Adapters (OpenAI / Local Models)"]
    end

    subgraph Ops ["Observability & Metrics"]
        PROM["Prometheus Server"]
        GRAF["Grafana Dashboards"]
    end

    PWA -->|HTTPS / REST| REST
    PWA -->|WSS / STOMP| WS
    PWA -.->|Direct Upload via Presigned URL| S3
    PWA -->|Authenticate| COG
    PWA -.->|Dev Login| DEV_AUTH

    REST --> AUTH_FILTERS
    WS --> AUTH_FILTERS
    AUTH_FILTERS --> AUTHZ
    AUTHZ --> MONGO
    S3_MGR --> S3

    REST -->|Explicit Consent Request| N8N
    N8N --> FASTAPI
    REST -->|Direct Internal Fallback| FASTAPI
    FASTAPI --> MODELS

    METRICS --> PROM
    PROM --> GRAF
```

## 2. Component Responsibilities

### 2.1 React 18 / TypeScript Vite PWA
- Responsive Glassmorphic UI with dynamic dark/light themes.
- Service worker for offline shell caching and background asset updates.
- IndexedDB outbox queue preventing duplicate messages via client-generated UUIDs (`clientMessageId`).
- SockJS/STOMP client for bi-directional real-time communication with automatic reconnection.
- Explicit AI consent modals before sharing selected chat context.

### 2.2 Spring Boot Backend
- Validates JWT tokens from Cognito or internal Dev Auth provider.
- Enforces strict conversation-level authorization (deny by default).
- Manages MongoDB data persistence for users, conversations, messages, reactions, scheduled messages, tasks, and polls.
- Manages S3 presigned upload/download authorization.
- Exposes Actuator metrics at `/actuator/prometheus`.

### 2.3 MongoDB Database
- Houses application metadata, conversation membership, message logs, and AI conversation memory.
- Enforces unique indexes on `cognitoSubject`, compound indexes on `(conversationId, createdAt)`, and idempotency indexes on `(conversationId, clientMessageId)`.

### 2.4 Amazon S3 (with Local Storage Fallback)
- Dedicated bucket for attachments, images, and audio voice notes.
- Private bucket access only via short-lived presigned URLs.
- Zero-credential local storage fallback for rapid offline development.

### 2.5 FastAPI AI Microservice
- Exposes typed endpoints for the 6 core AI capabilities.
- Strict Pydantic input/output schemas.
- Memory isolation: AI conversations are decoupled from chat history.
- Context injection requires explicit user authorization and backend validation.

### 2.6 Monitoring: Prometheus & Grafana
- Prometheus scrapes Spring Boot `/actuator/prometheus` and FastAPI `/metrics`.
- Pre-provisioned Grafana dashboards display API latency, HTTP status distributions, WebSocket traffic, and AI inference latency.
