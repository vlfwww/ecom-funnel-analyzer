param(
  [string]$OutputDirectory = ".\backups"
)

$ErrorActionPreference = "Stop"

if (-not $env:DB_NAME -or -not $env:DB_USER -or -not $env:DB_PASSWORD) {
  throw "Set DB_NAME, DB_USER and DB_PASSWORD environment variables before backup."
}

$pgDump = Get-Command pg_dump -ErrorAction SilentlyContinue
if (-not $pgDump) {
  throw "pg_dump is not installed or is not available in PATH."
}

New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupPath = Join-Path $OutputDirectory "$($env:DB_NAME)-$timestamp.dump"
$hostName = if ($env:DB_HOST) { $env:DB_HOST } else { "localhost" }
$port = if ($env:DB_PORT) { $env:DB_PORT } else { "5432" }
$env:PGPASSWORD = $env:DB_PASSWORD
try {
  & $pgDump.Source `
    --host $hostName `
    --port $port `
    --username $env:DB_USER `
    --format custom `
    --file $backupPath `
    $env:DB_NAME
  if ($LASTEXITCODE -ne 0) {
    throw "pg_dump failed with exit code $LASTEXITCODE."
  }
  Write-Output "Backup created: $backupPath"
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
