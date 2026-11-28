# ChatMee Observability & Monitoring Specification

## 1. Metrics Collection
Monitoring in ChatMee is handled via Prometheus and visualized in Grafana:
1. **Spring Boot Backend**:
   - Spring Boot Actuator with Micrometer Prometheus Registry exposes metrics at `/actuator/prometheus`.
   - Metrics tracked:
     - `http_server_requests_seconds`: Request counts, latency, and status codes (2xx, 4xx, 5xx).
     - `jvm_memory_used_bytes`: Heap and non-heap memory consumption.
     - `jvm_threads_live_threads`: Active thread count.
     - `process_uptime_seconds`: Application uptime.
2. **FastAPI AI Microservice**:
   - Prometheus Client exposes metrics at `/metrics`.
   - Metrics tracked:
     - `chatmee_ai_requests_total`: Counts by endpoint and HTTP status.
     - `chatmee_ai_request_latency_seconds`: Histogram of inference latencies.

## 2. Grafana Dashboards
- Pre-provisioned dashboard: `monitoring/grafana/dashboards/chatmee-overview.json`.
- Displays real-time HTTP throughput, error rates, AI inference times, and JVM resource consumption.
- Default credentials: `admin` / `chatmee_admin_monitor`.
- Access URL: `http://localhost:3000`.

## 3. Metrics Safety
- Raw message content and user tokens are NEVER exposed as metric labels to prevent high-cardinality performance degradation and private data leakage.
