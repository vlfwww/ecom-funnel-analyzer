$ErrorActionPreference = "Stop"
$wdCollapseStart = 1
$wdCollapseEnd = 0
$wdParagraph = 4
$wdCharacter = 1
$wdActiveEndPageNumber = 3

$src = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\Пояснительная_записка.docx"
$dst = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-layout-fixed.docx"
Copy-Item -LiteralPath $src -Destination $dst -Force

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$word.ScreenUpdating = $false
$doc = $word.Documents.Open($dst)

function Plain($range) {
  $s = $range.Text -replace [char]160, " " -replace "[\r\n\a\t]", " "
  return ($s -replace " +", " ").Trim()
}

function Caption-Before($table) {
  $p = $table.Range.Previous($wdParagraph, 1)
  for ($k = 0; $k -lt 3; $k++) {
    if ((Plain $p).Length -gt 0) { return $p }
    $p = $p.Previous($wdParagraph, 1)
  }
  return $p
}

function Find-BodyStart($doc, $pattern) {
  $hit = $null
  foreach ($p in $doc.Paragraphs) {
    $style = ""
    try { $style = [string]$p.Style.NameLocal } catch { continue }
    if ($style -match "главлени|TOC") { continue }
    $text = Plain $p.Range
    if ($text -match $pattern) { $hit = $p.Range.Start }
  }
  if ($null -eq $hit) { throw "Не найден фрагмент: $pattern" }
  return $hit
}

function Copy-RowText($srcRow, $dstRow) {
  $n = [Math]::Min($srcRow.Cells.Count, $dstRow.Cells.Count)
  for ($c = 1; $c -le $n; $c++) {
    $s = $srcRow.Cells.Item($c).Range.Duplicate
    $d = $dstRow.Cells.Item($c).Range.Duplicate
    $s.MoveEnd($wdCharacter, -1) | Out-Null
    $d.MoveEnd($wdCharacter, -1) | Out-Null
    $d.FormattedText = $s.FormattedText
  }
  $dstRow.AllowBreakAcrossPages = $false
  $dstRow.HeadingFormat = $false
}

function Table-Number($table) {
  $p = Caption-Before $table
  for ($k = 0; $k -lt 4; $k++) {
    $tx = Plain $p
    if ($tx -match "(\d+\.\d+)") { return $Matches[1] }
    $p = $p.Previous($wdParagraph, 1)
  }
  return $null
}

function Insert-Continuation($table, $number) {
  $prev = $table.Range.Previous($wdParagraph, 1)
  $prev.InsertParagraphAfter() | Out-Null
  $paraRange = $table.Range.Previous($wdParagraph, 1)
  $body = $paraRange.Duplicate
  $body.MoveEnd($wdCharacter, -1) | Out-Null
  $body.Text = "Продолжение таблицы $number"
  $inside = Plain $table.Rows.Item(1).Cells.Item(1).Range
  if ($inside -match "Продолжение") { throw "Подпись попала в ячейку таблицы $number" }
  $para = $paraRange.Paragraphs.Item(1)
  $para.Format.KeepWithNext = $true
  $para.Format.KeepTogether = $true
  $para.Format.FirstLineIndent = 0
  $para.Format.LeftIndent = 0
  $para.Format.RightIndent = 0
  $para.Format.SpaceBefore = 0
  $para.Format.SpaceAfter = 0
  $para.Format.Alignment = 0
  $para.Range.Font.Name = "Times New Roman"
  $para.Range.Font.Size = 14
  $para.Range.Font.Bold = $false
  $para.Range.Font.Italic = $false
  $para.Range.Font.Color = 0
}

function Split-Fully($table) {
  $current = $table
  $guard = 0
  while ($guard -lt 8) {
    $guard++
    $n = $current.Rows.Count
    if ($n -lt 3) { return $current.Range.End }
    $firstPage = $current.Rows.Item(1).Range.Information($wdActiveEndPageNumber)
    $splitAt = 0
    for ($r = 2; $r -le $n; $r++) {
      $pg = $current.Rows.Item($r).Range.Information($wdActiveEndPageNumber)
      if ($pg -gt $firstPage) { $splitAt = $r; break }
    }
    if ($splitAt -eq 0) { return $current.Range.End }
    if ($splitAt -le 2) {
      Write-Host "SKIP lone-header split rows=$n page=$firstPage"
      return $current.Range.End
    }
    $number = Table-Number $current
    if (-not $number) { throw "Нет номера у таблицы на стр. $firstPage" }
    $row = $current.Rows.Item($splitAt)
    $nextPage = $row.Range.Information($wdActiveEndPageNumber)
    $current.Split($row) | Out-Null
    $newTable = $row.Range.Tables.Item(1)
    $header = $current.Rows.Item(1)
    $inserted = $newTable.Rows.Add($newTable.Rows.Item(1))
    Copy-RowText $header $inserted
    Insert-Continuation $newTable $number
    Write-Host "SPLIT $number row $splitAt page $firstPage -> $nextPage"
    $current = $newTable
  }
  return $current.Range.End
}

try {
  $sec3 = Find-BodyStart $doc "3 ПРОЕКТИРОВАНИЕ И РЕАЛИЗАЦИЯ"
  $appendix = Find-BodyStart $doc "ПРИЛОЖЕНИЕ А"
  Write-Host "sec3=$sec3 appendix=$appendix tables=$($doc.Tables.Count)"

  $merged = 0
  for ($i = $doc.Tables.Count; $i -ge 2; $i--) {
    $t = $doc.Tables.Item($i)
    if ($t.Range.Start -lt $sec3 -or $t.Range.Start -ge $appendix) { continue }
    $probe = Caption-Before $t
    $text = Plain $probe
    if ($text -notmatch "^Продолжение таблицы") { continue }
    $prev = $doc.Tables.Item($i - 1)
    $gap = $t.Range.Start - $prev.Range.End
    if ($gap -gt 400) { Write-Host "FAR $text gap=$gap"; continue }
    $h1 = Plain $prev.Rows.Item(1).Cells.Item(1).Range
    $h2 = Plain $t.Rows.Item(1).Cells.Item(1).Range
    if ($h1 -ne $h2) { Write-Host "HEADER MISMATCH [$h1] / [$h2]"; continue }
    if ($t.Rows.Count -lt 2) { Write-Host "SHORT $text"; continue }
    $t.Rows.Item(1).Delete() | Out-Null
    $src = $doc.Tables.Item($i)
    $dst = $doc.Tables.Item($i - 1)
    $cap = Caption-Before $src
    if ((Plain $cap) -notmatch "^Продолжение таблицы") { throw "Подпись съехала: $text" }
    $wipe = $doc.Range($cap.Start, $src.Range.Start)
    $wipe.Delete() | Out-Null
    $src = $doc.Tables.Item($i)
    $dst = $doc.Tables.Item($i - 1)
    $moved = $src.Rows.Count
    for ($r = 1; $r -le $moved; $r++) {
      $newRow = $dst.Rows.Add()
      Copy-RowText $src.Rows.Item($r) $newRow
    }
    $src.Delete()
    $merged++
    Write-Host "MERGED $text rows=$moved"
  }
  Write-Host "merged=$merged tablesNow=$($doc.Tables.Count)"

  # If a continuation paragraph survived between still-separate tables, report it.
  $left = 0
  for ($i = 2; $i -le $doc.Tables.Count; $i++) {
    $t = $doc.Tables.Item($i)
    if ($t.Range.Start -lt $sec3 -or $t.Range.Start -ge $appendix) { continue }
    $probe = Caption-Before $t
    if ((Plain $probe) -match "^Продолжение таблицы") { $left++; Write-Host "STILL $($Matches[0])" }
  }
  Write-Host "continuations left before resplit=$left"
  foreach ($needle in @(
      "Содержимое полей ввода в вектор признаков не входит",
      "Интерфейс дашборда адаптируется под ширину",
      "Спроектированный интеллектуальный компонент решает задачу"
    )) {
    $chk = $doc.Content
    $chk.Find.ClearFormatting()
    $chk.Find.Text = $needle
    $chk.Find.Forward = $true
    $chk.Find.Wrap = 0
    if (-not $chk.Find.Execute()) { throw "После склейки пропал текст: $needle" }
  }
  Write-Host "merge text ok"

  $from = Find-BodyStart $doc "3\.1\.2 Архитектурные решения в нотации"
  $to = Find-BodyStart $doc "3\.1\.3 Архитектурные паттерны"
  $find = $doc.Content
  $find.Find.ClearFormatting()
  $find.Find.Text = "На рисунке 3.4 представлено размещение"
  $find.Find.Forward = $true
  $find.Find.Wrap = 0
  if (-not $find.Find.Execute()) { throw "Нет якоря рисунка 3.4" }
  $fig34 = $find.Start

  $zone = $doc.Range($from, $to)
  $paras = @()
  foreach ($p in $zone.Paragraphs) { $paras += $p }
  for ($i = 0; $i -lt $paras.Count; $i++) {
    $p = $paras[$i]
    $hasPic = $p.Range.InlineShapes.Count -gt 0
    $nextPic = $false
    $nextCaption = $false
    if ($i + 1 -lt $paras.Count) {
      $nextPic = $paras[$i + 1].Range.InlineShapes.Count -gt 0
      $nextCaption = (Plain $paras[$i + 1].Range).StartsWith("Рисунок")
    }
    $tx = Plain $p.Range
    $keep = $hasPic -or $nextPic -or ($nextCaption -and $tx.Length -eq 0) -or $tx.StartsWith("На рисунке 3.")
    $p.Format.KeepWithNext = [bool]$keep
    if (-not $hasPic) { $p.Format.KeepTogether = $false }
    if ($hasPic -and $p.Range.Start -lt $fig34) {
      foreach ($s in $p.Range.InlineShapes) {
        $s.LockAspectRatio = $true
        if ($s.Height -gt 215) { $s.Height = 215 }
        Write-Host ("IMG {0:N1} x {1:N1} pt" -f $s.Width, $s.Height)
      }
    }
  }

  $anchor = $doc.Content
  $anchor.Find.ClearFormatting()
  $anchor.Find.Text = "3.1.2 Архитектурные решения в нотации C4"
  $anchor.Find.Forward = $true
  $anchor.Find.Wrap = 0
  if (-not $anchor.Find.Execute()) { throw "Нет 3.1.2" }
  $sample = $anchor.Paragraphs.Item(1)
  $ins = $anchor.Duplicate
  $ins.Collapse($wdCollapseStart)
  $sentence = "Из таблицы 3.1 следует, что клиентский узел собирает события и показывает интерфейс, серверный узел хранит данные и считает индекс фрустрации, а прогноз отказа выполняет отдельный микросервис без доступа к базе данных."
  $ins.InsertBefore($sentence + "`r")
  $np = $ins.Paragraphs.Item(1)
  $np.Range.Font.Name = $sample.Range.Font.Name
  $np.Range.Font.Size = $sample.Range.Font.Size
  $np.Range.Font.Bold = $false
  $np.Range.Font.Italic = $false
  $np.Format.Alignment = $sample.Format.Alignment
  $np.Format.FirstLineIndent = $sample.Format.FirstLineIndent
  $np.Format.LineSpacingRule = $sample.Format.LineSpacingRule
  $np.Format.LineSpacing = $sample.Format.LineSpacing
  $np.Format.SpaceBefore = $sample.Format.SpaceBefore
  $np.Format.SpaceAfter = $sample.Format.SpaceAfter
  $np.Format.KeepWithNext = $false
  $np.Format.KeepTogether = $false
  Write-Host "conclusion inserted indent=$($sample.Format.FirstLineIndent) align=$($sample.Format.Alignment)"

  $doc.Repaginate()
  $sec3 = Find-BodyStart $doc "3 ПРОЕКТИРОВАНИЕ И РЕАЛИЗАЦИЯ"
  $appendix = Find-BodyStart $doc "ПРИЛОЖЕНИЕ А"
  $pos = $sec3
  $done = 0
  while ($done -lt 80) {
    $done++
    $found = $null
    foreach ($t in $doc.Tables) {
      if ($t.Range.Start -ge $pos -and $t.Range.Start -lt $appendix) { $found = $t; break }
    }
    if ($null -eq $found) { break }
    $pos = [int](Split-Fully $found) + 1
  }
  Write-Host "split pass done pos=$pos"

  if ($doc.TablesOfContents.Count -ge 1) {
    $doc.TablesOfContents.Item(1).Update()
    Write-Host "TOC updated"
  }
  $doc.Save()
  Write-Host "SAVED"
} finally {
  if ($doc) { $doc.Close($false) }
  if ($word.Documents.Count -eq 0) { $word.Quit() }
}
