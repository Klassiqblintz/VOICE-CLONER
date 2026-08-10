# Starts the Wav2Lip worker tunnel and re-points Vercel production at it.
# Run this after every PC reboot (quick-tunnel URLs change on restart):
#   powershell -ExecutionPolicy Bypass -File lipsync-worker\start-tunnel.ps1
$ErrorActionPreference = "Stop"

$cloudflared = "C:\Users\klass\cloudflared\cloudflared.exe"
if (-not (Test-Path $cloudflared)) {
    $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
    if ($cmd) { $cloudflared = $cmd.Source } else {
        throw "cloudflared not found. Download it from https://github.com/cloudflare/cloudflared/releases"
    }
}

try {
    $health = curl.exe -s -o NUL -w "%{http_code}" http://localhost:7860/ --max-time 5
    if ($health -ne "200") { throw "worker not healthy" }
} catch {
    throw "Wav2Lip worker is not running on http://localhost:7860 - start it with run-local.ps1 first"
}

Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep 2

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$log = Join-Path $scriptDir "tunnel.log"
$errLog = "$log.err"

$url = $null
for ($attempt = 1; $attempt -le 3 -and -not $url; $attempt++) {
    Write-Host "Attempt $attempt/3: starting tunnel..."
    Remove-Item $log, $errLog -Force -ErrorAction SilentlyContinue
    $p = Start-Process -FilePath $cloudflared -ArgumentList "tunnel", "--url", "http://localhost:7860", "--no-autoupdate" -RedirectStandardOutput $log -RedirectStandardError $errLog -WindowStyle Hidden -PassThru

    for ($i = 0; $i -lt 45; $i++) {
        Start-Sleep 1
        $matches = Select-String -Path $log, $errLog -Pattern "https://([a-z0-9-]+)\.trycloudflare\.com" -ErrorAction SilentlyContinue
        foreach ($m in $matches) {
            if ($m.Matches[0].Groups[1].Value -ne "api") {
                $url = $m.Matches[0].Value
                break
            }
        }
        if ($url) { break }
        if ($p.HasExited) { break }
    }
    if (-not $url) {
        Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force
        Start-Sleep 3
        continue
    }

    Write-Host "Tunnel: $url"
    Write-Host "Verifying worker through the tunnel..."
    $t = curl.exe -s -o NUL -w "%{http_code}" "$url/" --max-time 25 --retry 3 --retry-all-errors
    if ($t -eq "200") { break }
    Write-Host "Verification failed (HTTP $t), retrying..."
    $url = $null
    Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Sleep 3
}
if (-not $url) { throw "Tunnel failed to start - see $log" }

$vercel = Get-Command vercel -ErrorAction SilentlyContinue
if (-not $vercel) {
    Write-Host "vercel CLI not found - set LIPSYNC_SPACE_URL=$url manually in the Vercel dashboard and redeploy."
    exit 0
}

$repoRoot = Split-Path -Parent $scriptDir
Push-Location $repoRoot
try {
    # Native commands (vercel/node) write their banner to stderr; with
    # ErrorActionPreference=Stop, PS 5.1 turns that into a terminating error.
    $oldEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"

    Write-Host "Updating Vercel env var..."
    "$url" | vercel env add LIPSYNC_SPACE_URL production 2>&1 | Out-Host
    if ($LASTEXITCODE -ne 0) {
        vercel env rm LIPSYNC_SPACE_URL production --yes 2>&1 | Out-Host
        "$url" | vercel env add LIPSYNC_SPACE_URL production 2>&1 | Out-Host
    }
    Write-Host "Deploying to production..."
    vercel --prod --yes 2>&1 | Out-Host

    $ErrorActionPreference = $oldEap
} finally {
    Pop-Location
}
Write-Host "Done. Production lipsync now uses: $url"
