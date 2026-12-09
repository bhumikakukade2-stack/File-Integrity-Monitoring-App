@echo off
title AegisFIM - Starting Backend, AI Service, and Frontend
echo ============================================================
echo   AegisFIM - AI-Based File Integrity Checker ^& Monitoring
echo ============================================================
echo.

echo [1/3] Starting Backend API on http://localhost:5000 ...
start "AegisFIM Backend" cmd /k "cd /d %~dp0backend && npm run dev"

echo [2/3] Starting Python AI Service on http://localhost:5001 ...
if exist "%~dp0ai-service\venv\Scripts\python.exe" (
    start "AegisFIM AI Service" cmd /k "cd /d %~dp0ai-service && venv\Scripts\python.exe app.py"
) else (
    echo     Python venv not found - backend will use rule-based fallback.
)

echo [3/3] Starting Frontend Dashboard on http://localhost:5173 ...
start "AegisFIM Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo All services launched in separate windows!
echo Open http://localhost:5173 in your browser.
pause
