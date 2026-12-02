param(
  [string]$Source = "\\wsl.localhost\Ubuntu\home\ubuntu\personal\AssistantvcAI",
  [string]$Target = "C:\Users\jsvalencia\AssistantvcAI"
)

if (-not (Test-Path $Source)) {
  Write-Error "No se encontró la carpeta origen en WSL: $Source"
  exit 1
}

robocopy $Source $Target /MIR /XD node_modules dist dist-electron release .git /XF .env /NFL /NDL /NJH /NJS
$code = $LASTEXITCODE

if ($code -lt 8) {
  Write-Host "Sincronización completada ($Target)." -ForegroundColor Green
  exit 0
} else {
  Write-Error "Error en robocopy (código $code)."
  exit $code
}
