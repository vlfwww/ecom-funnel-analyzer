Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer"
$srcPath = Join-Path $root "_docx_work\note-before-sec2.docx"
$outPath = Join-Path $root "_docx_work\note-fixed.docx"
$base = Join-Path $root "_docx_work\extract\note-now"
$replace = @{
  "word/document.xml" = (Join-Path $base "word\document.xml")
  "word/media/image2.svg" = (Join-Path $base "word\media\image2.svg")
  "word/media/image4.svg" = (Join-Path $base "word\media\image4.svg")
  "word/media/image6.svg" = (Join-Path $base "word\media\image6.svg")
  "word/media/image7.png" = (Join-Path $base "word\media\image7.png")
}

if (Test-Path $outPath) { Remove-Item $outPath -Force }
$src = [System.IO.Compression.ZipFile]::OpenRead($srcPath)
$dst = [System.IO.Compression.ZipFile]::Open($outPath, [System.IO.Compression.ZipArchiveMode]::Create)
foreach ($entry in $src.Entries) {
  $name = $entry.FullName.Replace("\", "/")
  if ($replace.ContainsKey($name)) {
    [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($dst, $replace[$name], $name)
    Write-Output "new $name"
  } else {
    $created = $dst.CreateEntry($name)
    $input = $entry.Open()
    $output = $created.Open()
    $input.CopyTo($output)
    $output.Dispose()
    $input.Dispose()
  }
}
$dst.Dispose()
$src.Dispose()
Write-Output "built $outPath"

$targets = @(
  (Join-Path $root "Пояснительная_записка_раздел2.docx"),
  (Join-Path $root "Пояснительная_записка.docx")
)
foreach ($target in $targets) {
  try {
    [System.IO.File]::Copy($outPath, $target, $true)
    Write-Output "copied $target"
  } catch {
    Write-Output ("skip " + $target + " " + $_.Exception.Message)
  }
}
