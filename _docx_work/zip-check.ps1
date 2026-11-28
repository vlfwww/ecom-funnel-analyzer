Add-Type -AssemblyName System.IO.Compression.FileSystem
$files = @(
  "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\Пояснительная_записка_раздел2.docx",
  "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-before-sec2.docx"
)
foreach ($f in $files) {
  Write-Output "==== $f"
  $zip = [System.IO.Compression.ZipFile]::OpenRead($f)
  $names = $zip.Entries | ForEach-Object { $_.FullName }
  $dup = $names | Group-Object | Where-Object { $_.Count -gt 1 }
  Write-Output ("entries " + $names.Count + " dups " + @($dup).Count)
  $dup | ForEach-Object { Write-Output ("DUP " + $_.Name + " x" + $_.Count) }
  $zip.Entries | Where-Object { $_.FullName -match "document.xml$|image2.svg|image4.svg|image6.svg|image7.png|Content_Types" } | ForEach-Object {
    Write-Output ("{0} {1} method={2}" -f $_.FullName, $_.Length, $_.CompressionMethod)
  }
  $zip.Dispose()
}
