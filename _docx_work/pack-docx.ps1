Add-Type -AssemblyName System.IO.Compression.FileSystem
$src = Join-Path $PSScriptRoot "extracted"
$dst = Join-Path $PSScriptRoot "zapiska-out.zip"
$out = Join-Path (Split-Path $PSScriptRoot -Parent) "Пояснительная_записка_2_опроцентовка_v3.docx"
$bak = Join-Path (Split-Path $PSScriptRoot -Parent) "Пояснительная_записка_2_опроцентовка_v3.backup.docx"
if (-not (Test-Path $bak) -and (Test-Path $out)) { Copy-Item $out $bak -Force }
if (Test-Path $dst) { Remove-Item $dst -Force }
[System.IO.Compression.ZipFile]::CreateFromDirectory($src, $dst, [System.IO.Compression.CompressionLevel]::Optimal, $false)
Copy-Item $dst $out -Force
Write-Host "OK $out" (Get-Item $out).Length
