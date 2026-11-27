$ErrorActionPreference = "Stop"
$src = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-edit.docx"
$pdf = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-edit.pdf"
if (Test-Path -LiteralPath $pdf) { Remove-Item -LiteralPath $pdf -Force }
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$doc = $word.Documents.Open($src, $false, $true)
$doc.ExportAsFixedFormat($pdf, 17)
Write-Output ("PDF pages=" + $doc.ComputeStatistics(2))
$doc.Close($false)
$word.Quit()
