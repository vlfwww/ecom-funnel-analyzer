Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer"
$src = Join-Path $root "Пояснительная_записка.docx"
$bak = Join-Path $root "_docx_work\note-before-sec2.docx"
$out = Join-Path $root "_docx_work\note-sec2.docx"
$base = Join-Path $root "_docx_work\extract\note-now"

if (-not (Test-Path $bak)) {
  Copy-Item $src $bak
  Write-Output "backup created"
} else {
  Write-Output "backup exists"
}

Copy-Item $src $out -Force
$zip = [System.IO.Compression.ZipFile]::Open($out, [System.IO.Compression.ZipArchiveMode]::Update)

function Put([string]$entry, [string]$file) {
  $old = $zip.GetEntry($entry)
  if ($null -eq $old) { throw "missing $entry" }
  $old.Delete()
  [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
    $zip, $file, $entry, [System.IO.Compression.CompressionLevel]::Optimal)
  Write-Output "replaced $entry"
}

Put "word/document.xml" (Join-Path $base "word\document.xml")
Put "word/media/image2.svg" (Join-Path $base "word\media\image2.svg")
Put "word/media/image4.svg" (Join-Path $base "word\media\image4.svg")
Put "word/media/image6.svg" (Join-Path $base "word\media\image6.svg")
Put "word/media/image7.png" (Join-Path $base "word\media\image7.png")
$zip.Dispose()
Write-Output "packed $out"

try {
  [System.IO.File]::Copy($out, $src, $true)
  Write-Output "replaced original"
} catch {
  $alt = Join-Path $root "Пояснительная_записка_раздел2.docx"
  Copy-Item $out $alt -Force
  Write-Output ("locked " + $_.Exception.Message)
}
