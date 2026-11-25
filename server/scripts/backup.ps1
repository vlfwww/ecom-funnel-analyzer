# Резервное копирование PostgreSQL + шифрование архива AES-256 (OpenSSL)
param(
  [string]$OutDir = ".\backups",
  [string]$DatabaseUrl = $env:DATABASE_URL
)

if (-not $DatabaseUrl) {
  Write-Error "Set DATABASE_URL or pass -DatabaseUrl"
  exit 1
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$dump = Join-Path $OutDir "efa_$stamp.sql"
$archive = Join-Path $OutDir "efa_$stamp.sql.enc"

Write-Host "pg_dump -> $dump"
& pg_dump $DatabaseUrl -f $dump
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$pass = $env:BACKUP_PASSWORD
if (-not $pass) {
  Write-Error "Set BACKUP_PASSWORD for AES-256 encryption"
  exit 1
}

Write-Host "Encrypting with AES-256..."
& openssl enc -aes-256-cbc -salt -pbkdf2 -in $dump -out $archive -pass "pass:$pass"
Remove-Item $dump
Write-Host "Done: $archive"
Write-Host "Restore: openssl enc -d -aes-256-cbc -pbkdf2 -in $archive -out restore.sql -pass pass:**** ; psql `$DatabaseUrl -f restore.sql"
