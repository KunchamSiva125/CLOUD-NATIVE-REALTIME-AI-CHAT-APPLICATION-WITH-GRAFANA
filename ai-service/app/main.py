import time
from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import Counter, Histogram, generate_latest, CONTENT_TYPE_LATEST
from app.routers import ai

app = FastAPI(
    title="ChatMee AI Microservice",
    description="Dedicated AI microservice powering the 6 core ChatMee capabilities",
    version="1.0.0"
)

# Metrics
REQUEST_COUNT = Counter("chatmee_ai_requests_total", "Total AI requests", ["endpoint", "status"])
REQUEST_LATENCY = Histogram("chatmee_ai_request_latency_seconds", "AI request latency", ["endpoint"])

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ai.router)

@app.middleware("http")
async def monitor_requests(request, call_next):
    endpoint = request.url.path
    start_time = time.time()
    try:
        response = await call_next(request)
        latency = time.time() - start_time
        REQUEST_LATENCY.labels(endpoint=endpoint).observe(latency)
        REQUEST_COUNT.labels(endpoint=endpoint, status=response.status_code).inc()
        return response
    except Exception as e:
        REQUEST_COUNT.labels(endpoint=endpoint, status=500).inc()
        raise e

@app.get("/health")
def health():
    return {"status": "UP", "service": "chatmee-ai-service"}

@app.get("/metrics")
def metrics():
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)
