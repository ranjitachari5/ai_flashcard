$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"
$VenvActivate = Join-Path $BackendDir "venv\Scripts\Activate.ps1"

if (-not (Test-Path $BackendDir)) {
    throw "Backend folder not found at $BackendDir"
}

if (-not (Test-Path $FrontendDir)) {
    throw "Frontend folder not found at $FrontendDir"
}

if (-not (Test-Path $VenvActivate)) {
    throw "Backend virtual environment not found at $VenvActivate"
}

Write-Host "Starting backend and frontend..." -ForegroundColor Cyan

try {
    docker compose up -d
    Push-Location $BackendDir
    try {
        . $VenvActivate
        alembic upgrade head
    }
    finally {
        Pop-Location
    }
}
catch {
    Write-Warning "Could not start or migrate PostgreSQL automatically. Make sure Docker Desktop is running, then run: docker compose up -d"
}

$BackendCommand = @"
`$Host.UI.RawUI.WindowTitle = 'AI Flashcard Backend'
Set-Location '$BackendDir'
. '$VenvActivate'
uvicorn app.main:app --reload
"@

$FrontendCommand = @"
`$Host.UI.RawUI.WindowTitle = 'AI Flashcard Frontend'
Set-Location '$FrontendDir'
npm run dev
"@

Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $BackendCommand
Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $FrontendCommand

Write-Host "Backend:  http://localhost:8000" -ForegroundColor Green
Write-Host "API docs: http://localhost:8000/docs" -ForegroundColor Green
Write-Host "Frontend: http://localhost:5173" -ForegroundColor Green
