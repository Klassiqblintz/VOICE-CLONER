# Creates a venv, installs dependencies, and starts the Wav2Lip worker on http://localhost:7860
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$venv = Join-Path $root ".venv"
$py = Join-Path $venv "Scripts\python.exe"

if (-not (Test-Path $py)) {
    Write-Host "Creating virtual environment..."
    python -m venv $venv
}

Write-Host "Installing CPU torch..."
& $py -m pip install --quiet torch torchvision --index-url https://download.pytorch.org/whl/cpu --extra-index-url https://pypi.org/simple
if ($LASTEXITCODE -ne 0) { throw "torch install failed" }

Write-Host "Installing dependencies..."
& $py -m pip install --quiet -r (Join-Path $root "requirements.txt")
if ($LASTEXITCODE -ne 0) { throw "requirements install failed" }

Write-Host "Starting worker on http://localhost:7860"
Write-Host "(first run clones the Wav2Lip repo and downloads ~500MB of weights - be patient)"
& $py (Join-Path $root "app.py")
