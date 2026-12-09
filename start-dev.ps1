$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting AegisFIM Full-Stack Services..." -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; npm run dev"
if (Test-Path "$root\ai-service\venv\Scripts\python.exe") {
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ai-service'; .\venv\Scripts\python.exe app.py"
}
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"

Write-Host "Open http://localhost:5173 in your browser." -ForegroundColor Green
