# ChatMee Deployment Guide

## 1. Local Development (No Docker)
You can run each service natively on your development machine:
1. **Backend**:
   ```bash
   cd backend
   mvn spring-boot:run
   ```
   Runs on `http://localhost:8080`.
2. **AI Service**:
   ```bash
   cd ai-service
   py -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
   Runs on `http://localhost:8000`.
3. **Frontend**:
   ```bash
   cd frontend
   npm run dev
   ```
   Runs on `http://localhost:5173`.

## 2. Containerized Execution (Docker Compose)
To start all 7 services (Frontend, Backend, AI Service, MongoDB, n8n, Prometheus, Grafana):
```bash
docker compose up -d --build
```
Verify running containers:
```bash
docker compose ps
```
Shutdown:
```bash
docker compose down
```

## 3. Kubernetes Deployment
Manifests are located in `k8s/`:
```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/backend-deployment.yaml
kubectl apply -f k8s/frontend-deployment.yaml
kubectl apply -f k8s/ai-service-deployment.yaml
```
Verify pods:
```bash
kubectl get pods -n chatmee
```
