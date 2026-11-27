$ErrorActionPreference = "Stop"
$root = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer"
$src = Join-Path $root "Пояснительная_записка.docx"
$backup = Join-Path $root "_docx_work\note-before-docker.docx"
$jsonPath = Join-Path $root "_docx_work\section5-replacements.json"
$logPath = Join-Path $root "_docx_work\section5-edit-log.txt"
Copy-Item -LiteralPath $src -Destination $backup -Force

$utf8 = New-Object System.Text.UTF8Encoding $false
$data = [IO.File]::ReadAllText($jsonPath, $utf8) | ConvertFrom-Json

function PlainRange($range) {
  $s = $range.Text -replace [char]7, " " -replace "[\r\n\a]", " "
  return ($s -replace " +", " ").Trim()
}

function Plain($p) {
  return (PlainRange $p.Range)
}

function Set-KeepFormat($p, [string]$newText) {
  $body = $p.Range.Duplicate
  $body.MoveEnd(1, -1) | Out-Null
  $fontName = [string]$body.Font.Name
  $fontSize = $body.Font.Size
  $bold = $body.Font.Bold
  $italic = $body.Font.Italic
  $color = $body.Font.Color
  $align = $p.Format.Alignment
  $fl = $p.Format.FirstLineIndent
  $left = $p.Format.LeftIndent
  $right = $p.Format.RightIndent
  $sb = $p.Format.SpaceBefore
  $sa = $p.Format.SpaceAfter
  $lsr = $p.Format.LineSpacingRule
  $ls = $p.Format.LineSpacing
  $body.Text = $newText
  $again = $p.Range.Duplicate
  $again.MoveEnd(1, -1) | Out-Null
  if ($fontName) { $again.Font.Name = $fontName }
  if ($fontSize -and $fontSize -gt 0) { $again.Font.Size = $fontSize }
  $again.Font.Bold = $bold
  $again.Font.Italic = $italic
  $again.Font.Color = $color
  $p.Format.Alignment = $align
  $p.Format.FirstLineIndent = $fl
  $p.Format.LeftIndent = $left
  $p.Format.RightIndent = $right
  $p.Format.SpaceBefore = $sb
  $p.Format.SpaceAfter = $sa
  $p.Format.LineSpacingRule = $lsr
  $p.Format.LineSpacing = $ls
}

function Set-CellText($table, [int]$row, [int]$col, [string]$text) {
  $cell = $table.Cell($row, $col)
  $rng = $cell.Range.Duplicate
  $rng.MoveEnd(1, -1) | Out-Null
  $fontName = [string]$rng.Font.Name
  $fontSize = $rng.Font.Size
  $bold = $rng.Font.Bold
  $rng.Text = $text
  $cell2 = $table.Cell($row, $col)
  $rng2 = $cell2.Range.Duplicate
  $rng2.MoveEnd(1, -1) | Out-Null
  if ($fontName) { $rng2.Font.Name = $fontName }
  if ($fontSize -and $fontSize -gt 0) { $rng2.Font.Size = $fontSize }
  $rng2.Font.Bold = $bold
}

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$word.ScreenUpdating = $false
$doc = $null
$log = New-Object System.Text.StringBuilder
try {
  $doc = $word.Documents.Open($src)

  $courier = @()
  $in = $false
  foreach ($p in $doc.Paragraphs) {
    $style = ""
    try { $style = [string]$p.Style.NameLocal } catch { continue }
    if ($style -like "Оглавление*") { continue }
    $t = Plain $p
    if ($t.StartsWith("5.1.3 Из каталога")) { $in = $true }
    if ($t.StartsWith("5.1.9 ")) { break }
    if (-not $in) { continue }
    $font = [string]$p.Range.Font.Name
    if ($font -eq "Courier New" -and $t.Length -gt 0) {
      $courier += $p
    }
  }
  if ($courier.Count -ne 19) {
    $dump = ($courier | ForEach-Object { Plain $_ }) -join "`n"
    throw "Ожидалось 19 командных строк, найдено $($courier.Count)`n$dump"
  }
  $deleteAt = @(18, 17, 15, 14, 12, 11, 10, 8, 7, 2)
  foreach ($i in $deleteAt) {
    $old = Plain $courier[$i]
    $courier[$i].Range.Delete() | Out-Null
    [void]$log.AppendLine("DEL $old")
  }

  $courier2 = @()
  $in = $false
  foreach ($p in $doc.Paragraphs) {
    $style = ""
    try { $style = [string]$p.Style.NameLocal } catch { continue }
    if ($style -like "Оглавление*") { continue }
    $t = Plain $p
    if ($t.StartsWith("5.1.3 Из каталога")) { $in = $true }
    if ($t.StartsWith("5.1.9 ")) { break }
    if (-not $in) { continue }
    $font = [string]$p.Range.Font.Name
    if ($font -eq "Courier New" -and $t.Length -gt 0) {
      $courier2 += $p
    }
  }
  if ($courier2.Count -ne $data.commands.Count) {
    $dump = ($courier2 | ForEach-Object { Plain $_ }) -join "`n"
    throw "После удаления командных строк $($courier2.Count), ожидалось $($data.commands.Count)`n$dump"
  }
  for ($i = 0; $i -lt $courier2.Count; $i++) {
    $old = Plain $courier2[$i]
    Set-KeepFormat $courier2[$i] ([string]$data.commands[$i])
    [void]$log.AppendLine("CMD $old => $($data.commands[$i])")
  }

  foreach ($item in $data.paragraphs) {
    $hits = @()
    foreach ($p in $doc.Paragraphs) {
      $style = ""
      try { $style = [string]$p.Style.NameLocal } catch { continue }
      if ($style -like "Оглавление*") { continue }
      $t = Plain $p
      if ($t.StartsWith([string]$item.prefix)) { $hits += $p }
    }
    if ($hits.Count -ne 1) { throw "Префикс «$($item.prefix)»: найдено $($hits.Count)" }
    Set-KeepFormat $hits[0] ([string]$item.text)
    [void]$log.AppendLine("OK $($item.prefix)")
  }

  $table = $null
  foreach ($tbl in $doc.Tables) {
    if ($tbl.Columns.Count -ne 4) { continue }
    $h1 = PlainRange $tbl.Cell(1, 1).Range
    $h2 = PlainRange $tbl.Cell(1, 2).Range
    $port = PlainRange $tbl.Cell(2, 3).Range
    if ($h1 -eq "Узел" -and $h2 -eq "Каталог" -and $port -eq "5173") {
      $table = $tbl
      break
    }
  }
  if (-not $table) { throw "Таблица 5.1 не найдена" }
  Set-CellText $table 2 3 "8080"
  Set-CellText $table 2 4 "http://localhost:8080"
  Set-CellText $table 3 3 "сеть Compose"
  Set-CellText $table 3 4 "сервис server: healthy"
  Set-CellText $table 4 3 "сеть Compose"
  Set-CellText $table 4 4 "сервис ml-service: healthy"
  Set-CellText $table 5 3 "сеть Compose"
  Set-CellText $table 5 4 "сервис ai-service: healthy"
  Set-CellText $table 6 2 "postgres"
  Set-CellText $table 6 3 "5432 на 127.0.0.1"
  Set-CellText $table 6 4 "сервис postgres: healthy"
  [void]$log.AppendLine("TABLE 5.1 updated")

  foreach ($toc in $doc.TablesOfContents) { $toc.Update() }
  $doc.Save()
  [void]$log.AppendLine("SAVED")
}
finally {
  if ($doc) { $doc.Close() }
  $word.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
}
[IO.File]::WriteAllText($logPath, $log.ToString(), $utf8)
Write-Output $log.ToString()
