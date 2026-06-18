$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"
$BackendEnv = Join-Path $BackendDir ".env"
$FrontendEnv = Join-Path $FrontendDir ".env"
$BackendEnvExample = Join-Path $BackendDir ".env.example"
$FrontendEnvExample = Join-Path $FrontendDir ".env.example"
$VenvDir = Join-Path $BackendDir "venv"
$VenvPython = Join-Path $VenvDir "Scripts\python.exe"
$VenvActivate = Join-Path $VenvDir "Scripts\Activate.ps1"

function Test-Command($Name) {
    return $null -ne (Get-Command $Name -ErrorAction SilentlyContinue)
}

function Confirm-Step($Message) {
    $answer = Read-Host "$Message [y/N]"
    return $answer -match "^(y|yes)$"
}

function Install-WithWinget($PackageId, $Name) {
    if (-not (Test-Command "winget")) {
        throw "winget was not found. Install $Name manually, then open a new PowerShell window and run .\run.ps1 again."
    }

    if (-not (Confirm-Step "$Name is missing. Install it now with winget?")) {
        throw "$Name is required. Install it manually, then open a new PowerShell window and run .\run.ps1 again."
    }

    winget install --id $PackageId --exact --source winget --accept-package-agreements --accept-source-agreements
    if ($LASTEXITCODE -ne 0) {
        throw "$Name installation failed. Install it manually, then open a new PowerShell window and run .\run.ps1 again."
    }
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

function Update-EnvValue($Path, $Name, $Value) {
    $escapedValue = $Value -replace "\\", "\\"
    $content = Get-Content -Raw -Path $Path
    if ($content -match "(?m)^$Name=") {
        $content = $content -replace "(?m)^$Name=.*$", "$Name=$escapedValue"
    }
    else {
        $content = $content.TrimEnd() + "`r`n$Name=$escapedValue`r`n"
    }
    Set-Content -Path $Path -Value $content
}

Write-Host "AI Flashcard Generator first-run setup" -ForegroundColor Cyan

$PythonCommand = Get-PythonCommand
if (-not $PythonCommand) {
    Install-WithWinget "Python.Python.3.12" "Python 3.12"
    $PythonCommand = Get-PythonCommand
    if (-not $PythonCommand) {
        throw "Python was installed, but this PowerShell session cannot see it yet. Open a new PowerShell window and run .\run.ps1 again."
    }
}

if (-not (Test-Command "node")) {
    Install-WithWinget "OpenJS.NodeJS.LTS" "Node.js LTS"
}

if (-not (Test-Command "npm.cmd")) {
    throw "npm was not found after checking Node.js. Open a new PowerShell window and run .\run.ps1 again."
}

if (-not (Test-Command "docker")) {
    Install-WithWinget "Docker.DockerDesktop" "Docker Desktop"
    if (-not (Test-Command "docker")) {
        throw "Docker Desktop was installed, but this PowerShell session cannot see docker yet. Open Docker Desktop, then open a new PowerShell window and run .\run.ps1 again."
    }
}

if (-not (Test-Path $BackendEnv)) {
    Copy-Item $BackendEnvExample $BackendEnv
}

if (-not (Test-Path $FrontendEnv)) {
    Copy-Item $FrontendEnvExample $FrontendEnv
}

$envContent = Get-Content -Raw -Path $BackendEnv
if ($envContent -match "JWT_SECRET=replace-with-a-long-random-secret") {
    $jwtSecret = [Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
    Update-EnvValue $BackendEnv "JWT_SECRET" $jwtSecret
}

$envContent = Get-Content -Raw -Path $BackendEnv
if ($envContent -match "GROQ_API_KEY=replace-with-your-server-side-groq-key" -or $envContent -match "(?m)^GROQ_API_KEY=\s*$") {
    $groqKey = Read-Host "Paste your Groq API key"
    if ([string]::IsNullOrWhiteSpace($groqKey)) {
        throw "Groq API key is required for AI generation. Run this script again after creating one."
    }
    Update-EnvValue $BackendEnv "GROQ_API_KEY" $groqKey.Trim()
}

Write-Host "Installing backend dependencies..." -ForegroundColor Cyan
if (-not (Test-Path $VenvPython)) {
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

Write-Host "Starting PostgreSQL..." -ForegroundColor Cyan
try {
    docker compose up -d
    if ($LASTEXITCODE -ne 0) {
        throw "docker compose failed"
    }
}
catch {
    $dockerDesktopPath = Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"
    if (Test-Path $dockerDesktopPath) {
        if (Confirm-Step "Docker Desktop is installed but may not be running. Start Docker Desktop now?") {
            Start-Process -FilePath $dockerDesktopPath
            Write-Host "Waiting for Docker Desktop to start..." -ForegroundColor Yellow
            $ready = $false
            for ($i = 0; $i -lt 60; $i++) {
                Start-Sleep -Seconds 3
                docker info *> $null
                if ($LASTEXITCODE -eq 0) {
                    $ready = $true
                    break
                }
            }

            if ($ready) {
                docker compose up -d
                if ($LASTEXITCODE -ne 0) {
                    throw "docker compose failed after Docker Desktop started"
                }
            }
            else {
                throw "Docker Desktop did not become ready in time. Start Docker Desktop manually, then run .\run.ps1 again."
            }
        }
        else {
            throw "Docker Desktop must be running before PostgreSQL can start."
        }
    }
    else {
        throw "Docker failed to start PostgreSQL. Start Docker Desktop, then run .\run.ps1 again."
    }
}

Write-Host "Running database migrations..." -ForegroundColor Cyan
Push-Location $BackendDir
try {
    . $VenvActivate
    alembic upgrade head
}
finally {
    Pop-Location
}

Write-Host "Starting app..." -ForegroundColor Cyan
& (Join-Path $Root "start.ps1")
