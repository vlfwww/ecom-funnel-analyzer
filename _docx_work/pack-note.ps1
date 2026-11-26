Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$src = "D:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note_extract"
$dst = "D:\ucheba\4 курс\КП\ecom-funnel-analyzer\Пояснительная_записка_3_опроцентовка.docx"
$backup = "D:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-backup.docx"
if (-not (Test-Path $backup)) { Copy-Item -LiteralPath $dst -Destination $backup -Force }

$tmp = "D:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-new.docx"
if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Force }
$zip = [System.IO.Compression.ZipFile]::Open($tmp, [System.IO.Compression.ZipArchiveMode]::Create)
Get-ChildItem -LiteralPath $src -Recurse -File | Where-Object { $_.Name -ne "_src.zip" } | ForEach-Object {
  $rel = $_.FullName.Substring($src.Length).TrimStart("\").Replace("\", "/")
  [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel)
}
$zip.Dispose()
try {
  Copy-Item -LiteralPath $tmp -Destination $dst -Force
  Write-Output "replaced original"
} catch {
  Write-Output "locked, left note-new.docx: $($_.Exception.Message)"
}
Write-Output ("size " + (Get-Item -LiteralPath $tmp).Length)
