$ErrorActionPreference = "Stop"
$ollama = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama.exe"
if (-not (Test-Path $ollama)) {
    Write-Host "Ollama n'a pas été trouvé après l'installation."
    exit 1
}
$ready = $false
for ($i = 0; $i -lt 90; $i++) {
    try {
        Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2 | Out-Null
        $ready = $true
        break
    } catch { Start-Sleep -Seconds 2 }
}
if (-not $ready) {
    Write-Host "Le moteur Ollama ne répond pas. Relancez NOVA après avoir démarré Ollama."
    exit 1
}
Write-Host "Téléchargement du modèle Qwen 2.5 3B. Cela peut prendre plusieurs minutes."
& $ollama pull qwen2.5:3b
if ($LASTEXITCODE -ne 0) {
    Write-Host "Le téléchargement du modèle a échoué. Réessayez avec : ollama pull qwen2.5:3b"
    exit $LASTEXITCODE
}
Write-Host "Modèle installé. NOVA AI est prêt."
