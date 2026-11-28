
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$docx = 'd:/ucheba/4 курс/КП/ecom-funnel-analyzer/Пояснительная_записка.docx'
$xml = 'd:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/document.xml'
$png = 'd:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/fig36.png'
$zip = [System.IO.Compression.ZipFile]::Open($docx, 'Update')
function Replace([string]$name, [string]$src) {
  $old = $zip.Entries | Where-Object { $_.FullName -eq $name }
  if (-not $old) { throw "missing $name" }
  $old.Delete()
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $src, $name) | Out-Null
}
Replace 'word/document.xml' $xml
Replace 'word/media/image15.png' $png
$zip.Dispose()
Write-Output 'docx updated'
