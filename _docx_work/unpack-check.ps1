Add-Type -AssemblyName System.IO.Compression.FileSystem
$dest = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\extract\packed-check"
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
[System.IO.Compression.ZipFile]::ExtractToDirectory(
  "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-sec2.docx",
  $dest)
Write-Output "extracted"
Get-Item "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\Пояснительная_записка_раздел2.docx" | Select-Object Name, Length
