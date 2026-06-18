$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"
$VenvDir = Join-Path $BackendDir "venv"
$VenvPython = Join-Path $BackendDir "venv\Scripts\python.exe"

function Test-Command($Name) {
    return $null -ne (Get-Command $Name -ErrorAction SilentlyContinue)
}

function Get-PythonCommand {
    $candidates = @(
        @{ Command = "py"; Args = @("-3.12") },
        @{ Command = "py"; Args = @("-3.11") },
        @{ Command = "python"; Args = @() },
        @{ Command = "python3"; Args = @() }
    )

    foreach ($candidate in $candidates) {
        if (-not (Test-Command $candidate.Command)) {
            continue
        }

        try {
            $versionOutput = & $candidate.Command @($candidate.Args) --version 2>&1
            if ($LASTEXITCODE -eq 0 -and $versionOutput -match "Python (3\.(11|12|13)\.\d+)") {
                return $candidate
            }
        }
        catch {
            continue
        }
    }

    return $null
}

Write-Host "Installing backend dependencies..." -ForegroundColor Cyan
if (-not (Test-Path $VenvPython)) {
    $PythonCommand = Get-PythonCommand
    if (-not $PythonCommand) {
        throw "No suitable Python runtime found. Install Python 3.12 from https://www.python.org/downloads/windows/ and check 'Add python.exe to PATH', then open a new PowerShell window and run .\install.ps1 again."
    }

    & $PythonCommand.Command @($PythonCommand.Args) -m venv $VenvDir
}

if (-not (Test-Path $VenvPython)) {
    throw "Virtual environment creation failed. Expected Python at $VenvPython"
}

& $VenvPython -m pip install --upgrade pip
& $VenvPython -m pip install -r (Join-Path $BackendDir "requirements.txt")

Write-Host "Installing frontend dependencies..." -ForegroundColor Cyan
Push-Location $FrontendDir
try {
    npm.cmd install
}
finally {
    Pop-Location
}

if (-not (Test-Path (Join-Path $BackendDir ".env"))) {
    Copy-Item (Join-Path $BackendDir ".env.example") (Join-Path $BackendDir ".env")
    Write-Warning "Created backend\.env from backend\.env.example. Update JWT_SECRET and GROQ_API_KEY before using AI generation."
}

if (-not (Test-Path (Join-Path $FrontendDir ".env"))) {
    Copy-Item (Join-Path $FrontendDir ".env.example") (Join-Path $FrontendDir ".env")
}

Write-Host "Install complete. Run .\start.ps1 to start the app." -ForegroundColor Green
