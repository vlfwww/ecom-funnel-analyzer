$ErrorActionPreference = "Stop"
$src = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\Пояснительная_записка.docx"
$pdf = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-live.pdf"
if (Test-Path -LiteralPath $pdf) { Remove-Item -LiteralPath $pdf -Force }
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$doc = $word.Documents.Open($src, $false, $true)
try {
  $doc.ExportAsFixedFormat($pdf, 17)
  Write-Output "PDF_OK pages=$($doc.ComputeStatistics(2))"
} finally {
  $doc.Close($false)
  if ($word.Documents.Count -eq 0) { $word.Quit() }
}
