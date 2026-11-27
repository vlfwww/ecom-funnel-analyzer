$ErrorActionPreference = "Stop"
$wdFindStop = 0
$src = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\Пояснительная_записка.docx"
$pdf = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-live.pdf"
if (Test-Path -LiteralPath $pdf) { Remove-Item -LiteralPath $pdf -Force }

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$doc = $word.Documents.Open($src, $false, $true)

function Find-Hits($text, $limit) {
  $range = $doc.Content.Duplicate
  $find = $range.Find
  $find.ClearFormatting() | Out-Null
  $find.Text = $text
  $find.Forward = $true
  $find.Wrap = $wdFindStop
  $find.MatchCase = $false
  $n = 0
  while ($n -lt $limit -and $find.Execute()) {
    $n++
    $page = $range.Information(3)
    $raw = ($range.Paragraphs.Item(1).Range.Text -replace "[\r\n\a]", " ").Trim()
    if ($raw.Length -gt 90) { $raw = $raw.Substring(0, 90) }
    Write-Output ("p{0} start={1} | {2}" -f $page, $range.Start, $raw)
    $next = $range.End + 1
    if ($next -ge $doc.Content.End) { break }
    $range.SetRange($next, $doc.Content.End)
    $find = $range.Find
    $find.ClearFormatting() | Out-Null
    $find.Text = $text
    $find.Forward = $true
    $find.Wrap = $wdFindStop
  }
  if ($n -eq 0) { Write-Output "NONE $text" }
}

$needles = @(
  "Рисунок 3.13 –",
  "4 ТЕСТИРОВАНИЕ И ПРОВЕРКА",
  "Таблица 4.1 –",
  "Таблица 4.2 –",
  "Таблица 4.3 –",
  "Таблица 4.4 –",
  "Таблица 4.5 –",
  "Таблица 4.6 –",
  "Таблица 4.7 –",
  "Продолжение таблицы 4."
)
foreach ($t in $needles) {
  Write-Output "==== $t"
  Find-Hits $t 6
}

$doc.ExportAsFixedFormat($pdf, 17)
Write-Output "PDF_OK"
$doc.Close($false)
$word.Quit()
Write-Output "DONE"
