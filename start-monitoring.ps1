# ChatMee Real-Time AI Chat Application - Monitoring Quickstart
# Launches Prometheus (9090) and Grafana (3000) via Docker Compose

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   ChatMee Admin Dashboard: Prometheus & Grafana Setup    " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Check Docker Desktop status
Write-Host "[1/3] Checking Docker daemon status..." -ForegroundColor Yellow
$dockerProcess = Get-Process "Docker Desktop" -ErrorAction SilentlyContinue
if (-not $dockerProcess) {
    Write-Host "Docker Desktop is not currently running." -ForegroundColor Yellow
    $dockerPath = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    if (Test-Path $dockerPath) {
        Write-Host "Starting Docker Desktop from $dockerPath..." -ForegroundColor Green
        Start-Process $dockerPath
        Write-Host "Waiting 15 seconds for Docker engine to initialize..." -ForegroundColor Cyan
        Start-Sleep -Seconds 15
    } else {
        Write-Host "Docker Desktop not found at standard path. Please launch Docker Desktop manually." -ForegroundColor Red
    }
} else {
    Write-Host "Docker Desktop process is running." -ForegroundColor Green
}

# 2. Start Prometheus & Grafana containers
Write-Host ""
Write-Host "[2/3] Starting Prometheus and Grafana containers via Docker Compose..." -ForegroundColor Yellow
try {
    docker compose up -d prometheus grafana
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Prometheus & Grafana containers started successfully!" -ForegroundColor Green
    } else {
        Write-Host "Failed to start containers. Please verify Docker is running and try again." -ForegroundColor Red
    }
} catch {
    Write-Host "Error executing docker command: $_" -ForegroundColor Red
}

# 3. Print URLs and Credentials
Write-Host ""
Write-Host "[3/3] Monitoring Service Endpoints:" -ForegroundColor Cyan
Write-Host "----------------------------------------------------------"
Write-Host "  * Grafana Dashboard:   http://localhost:3000" -ForegroundColor Green
Write-Host "    - Default User:      admin" -ForegroundColor White
Write-Host "    - Default Password:  chatmee_admin_monitor" -ForegroundColor White
Write-Host "    - Preloaded Dash:    http://localhost:3000/d/chatmee-platform-overview" -ForegroundColor White
Write-Host ""
Write-Host "  * Prometheus Engine:   http://localhost:9090" -ForegroundColor Green
Write-Host "    - Targets Status:    http://localhost:9090/targets" -ForegroundColor White
Write-Host "    - Graph / PromQL:    http://localhost:9090/graph" -ForegroundColor White
Write-Host ""
Write-Host "  * Spring Boot Actuator:http://localhost:8080/actuator/prometheus" -ForegroundColor Green
Write-Host "  * FastAPI AI Metrics:  http://localhost:8000/metrics" -ForegroundColor Green
Write-Host "  * In-App Web Admin:    http://localhost:5173 (Click Activity icon)" -ForegroundColor Green
Write-Host "----------------------------------------------------------"
Write-Host ""
Write-Host "Setup complete! You can view the embedded dashboard directly inside ChatMee." -ForegroundColor Cyan
