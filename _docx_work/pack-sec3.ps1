Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer"
$srcPath = Join-Path $root "Пояснительная_записка.docx"
$outPath = Join-Path $root "_docx_work\note-sec3.docx"
$base = Join-Path $root "_docx_work\extract\sec3-live"
$bak = Join-Path $root "_docx_work\note-before-sec3.docx"
if (-not (Test-Path $bak)) { Copy-Item $srcPath $bak -Force }

$replace = @{
  "word/document.xml" = (Join-Path $base "word\document.xml")
  "word/media/image11.png" = (Join-Path $base "word\media\image11.png")
  "word/media/image13.png" = (Join-Path $base "word\media\image13.png")
  "word/media/image16.png" = (Join-Path $base "word\media\image16.png")
  "word/media/image19.png" = (Join-Path $base "word\media\image19.png")
  "word/media/image20.png" = (Join-Path $base "word\media\image20.png")
  "word/media/image21.png" = (Join-Path $base "word\media\image21.png")
  "word/media/image22.png" = (Join-Path $base "word\media\image22.png")
  "word/media/image23.png" = (Join-Path $base "word\media\image23.png")
  "word/media/image25.png" = (Join-Path $base "word\media\image25.png")
  "word/media/image26.png" = (Join-Path $base "word\media\image26.png")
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

$targets = @(
  (Join-Path $root "Пояснительная_записка.docx")
)
foreach ($t in $targets) {
  try {
    Copy-Item $outPath $t -Force
    Write-Output "updated $t"
  } catch {
    Write-Output "locked $t $($_.Exception.Message)"
  }
}
Write-Output "built $outPath"
