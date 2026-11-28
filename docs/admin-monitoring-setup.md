# ChatMee Admin Dashboard: Prometheus & Grafana Setup Guide

This guide details how to monitor the **ChatMee Real-Time AI Chat Application** using **Prometheus** (Time Series Database & Metric Collector) and **Grafana** (Visualization & Operational Dashboard).

---

## 1. Architecture Overview

```mermaid
flowchart LR
    subgraph Services["Core Application Services"]
        Backend["Spring Boot Backend (:8080)<br/>Micrometer Actuator<br/>/actuator/prometheus"]
        AIService["FastAPI AI Service (:8000)<br/>Prometheus FastAPI Client<br/>/metrics"]
    end

    subgraph Monitoring["Monitoring Infrastructure"]
        Prometheus["Prometheus TSDB (:9090)<br/>Scrapes /actuator/prometheus & /metrics every 5s"]
        Grafana["Grafana Platform (:3000)<br/>Pre-provisioned ChatMee Dashboard"]
    end

    subgraph UI["Admin Dashboard Interface"]
        Frontend["ChatMee Web App (:5173)<br/>Admin Tab (Activity Icon)<br/>Embedded Grafana + Live Telemetry"]
    end

    Backend -->|Scraped every 5s| Prometheus
    AIService -->|Scraped every 5s| Prometheus
    Prometheus -->|Datasource query| Grafana
    Grafana -->|Embedded iframe & direct link| Frontend
    Backend -->|Actuator REST API| Frontend
```

---

## 2. Quickstart (One-Click Launch)

### Option A: Using the PowerShell Script
Open PowerShell in the project root and run:
```powershell
.\start-monitoring.ps1
```

### Option B: Using the Windows Batch File
Double-click `start-monitoring.bat` or run:
```cmd
start-monitoring.bat
```

### Option C: Using Docker Compose Directly
```bash
docker compose up -d prometheus grafana
```

---

## 3. Endpoints & Credentials

| Service | Port | Endpoint | Purpose | Credentials |
| :--- | :--- | :--- | :--- | :--- |
| **In-App Admin Tab** | 5173 | `http://localhost:5173` | Unified ChatMee Admin View with Embedded Grafana | ChatMee account |
| **Grafana Platform** | 3000 | `http://localhost:3000` | Full Visual Dashboard | `admin` / `chatmee_admin_monitor` |
| **Grafana Dashboard**| 3000 | `http://localhost:3000/d/chatmee-platform-overview` | Pre-configured Platform Overview | Anonymous or `admin` |
| **Prometheus TSDB**  | 9090 | `http://localhost:9090` | Expression Browser & Target Health | None |
| **Prometheus Targets**| 9090| `http://localhost:9090/targets` | Scrape Target Verification | None |
| **Backend Actuator** | 8080 | `http://localhost:8080/actuator/prometheus` | Spring Boot Micrometer Prometheus stream | Public (Permitted in SecurityConfig) |
| **AI Service Metrics**| 8000 | `http://localhost:8000/metrics` | FastAPI NLP & Audio Metrics | Public |

---

## 4. Key Metrics Tracked

### Spring Boot Backend Metrics
- **JVM Heap Memory Utilization**: `jvm_memory_used_bytes{area="heap"}` vs `jvm_memory_max_bytes{area="heap"}`
- **Active Threads**: `jvm_threads_live_threads` (tracks WebSocket & Tomcat thread concurrency)
- **HTTP Request Rate & Status**: `rate(http_server_requests_seconds_count[1m])` grouped by `status` (200, 400, 401, 500)
- **HTTP Response Latency**: `http_server_requests_seconds_sum` / `http_server_requests_seconds_count`
- **Garbage Collection Pauses**: `rate(jvm_gc_pause_seconds_sum[1m])`
- **CPU Usage**: `process_cpu_usage` and `system_cpu_usage`

### FastAPI AI Microservice Metrics
- **AI Requests / sec**: `rate(chatmee_ai_requests_total[1m])` by endpoint (`/translate`, `/summarize`, `/transcribe`)
- **AI Inference Latency**: `rate(chatmee_ai_request_latency_seconds_sum[1m])` / `rate(chatmee_ai_request_latency_seconds_count[1m])`
- **Process Memory & GC**: `python_gc_objects_collected_total`

---

## 5. In-App Single Pane of Glass

The ChatMee Web Interface includes a dedicated **Admin & Monitoring** tab accessible from the left navigation bar (Activity icon).

Features:
1. **Live System Health Cards**: Real-time status badges for Spring Boot, AI Microservice, Prometheus, and Grafana.
2. **Instant Quick-Tiles**: Live JVM Heap gauge, Active Threads counter, Process CPU %, and Uptime.
3. **Embedded Grafana Viewer**: Displays the full Grafana dashboard right inside ChatMee without needing to open a separate browser tab (enabled via `GF_SECURITY_ALLOW_EMBEDDING=true` and `GF_AUTH_ANONYMOUS_ENABLED=true`).
4. **PromQL Quick Launchers**: One-click shortcuts to execute key PromQL queries directly in Prometheus.

---

## 6. Standalone Setup (Without Docker)

If you prefer to run Prometheus and Grafana as native Windows binaries without Docker:

1. **Prometheus Standalone**:
   - Download the Prometheus Windows binary from [prometheus.io/download](https://prometheus.io/download/).
   - Copy `monitoring/prometheus/prometheus.yml` into your Prometheus directory.
   - Run:
     ```cmd
     prometheus.exe --config.file=prometheus.yml
     ```

2. **Grafana Standalone**:
   - Download Grafana for Windows from [grafana.com/grafana/download](https://grafana.com/grafana/download?platform=windows).
   - In `conf/defaults.ini` (or `conf/custom.ini`), set:
     ```ini
     [security]
     allow_embedding = true
     [auth.anonymous]
     enabled = true
     org_role = Admin
     ```
   - Run:
     ```cmd
     bin\grafana-server.exe
     ```
   - Import `monitoring/grafana/dashboards/chatmee-overview.json` via **Dashboards -> Import** in Grafana.
