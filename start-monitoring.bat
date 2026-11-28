@echo off
title ChatMee Admin Dashboard - Prometheus ^& Grafana Startup
echo ==========================================================
echo    ChatMee Admin Dashboard: Prometheus ^& Grafana Setup   
echo ==========================================================
echo.

echo [1/2] Launching Prometheus and Grafana via Docker Compose...
docker compose up -d prometheus grafana

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [WARNING] Docker command failed. Please ensure Docker Desktop is open and running.
    echo If Docker Desktop is not running, launch Docker Desktop and re-run this script.
    echo.
) else (
    echo.
    echo [SUCCESS] Monitoring containers are up!
    echo.
)

echo [2/2] Access Endpoints:
echo ----------------------------------------------------------
echo   - Grafana Dashboard:    http://localhost:3000
echo     User:                 admin
echo     Password:             chatmee_admin_monitor
echo     Dashboard:            http://localhost:3000/d/chatmee-platform-overview
echo.
echo   - Prometheus TSDB:      http://localhost:9090
echo     Targets:              http://localhost:9090/targets
echo.
echo   - In-App Web Admin:     http://localhost:5173 (Activity Icon)
echo ----------------------------------------------------------
echo.
pause
