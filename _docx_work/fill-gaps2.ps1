$ErrorActionPreference = "Stop"
$wdFindStop = 0
$wdCharacter = 1
$dst = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-edit.docx"
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$doc = $word.Documents.Open($dst)

function Find-Unique($snippet) {
  $range = $doc.Content.Duplicate
  $find = $range.Find
  $find.ClearFormatting() | Out-Null
  $find.Text = $snippet
  $find.Forward = $true
  $find.Wrap = $wdFindStop
  $hits = @()
  $prevEnd = -1
  while ($find.Execute()) {
    if ($range.End -le $prevEnd) { break }
    $prevEnd = $range.End
    $hits += $range.Duplicate
    $next = $range.End + 1
    if ($next -ge $doc.Content.End) { break }
    $range.SetRange($next, $doc.Content.End)
    $find = $range.Find
    $find.ClearFormatting() | Out-Null
    $find.Text = $snippet
    $find.Forward = $true
    $find.Wrap = $wdFindStop
  }
  if ($hits.Count -ne 1) { throw "Ожидался 1 фрагмент «$snippet», найдено $($hits.Count)" }
  return $hits[0]
}

function Add-After($snippet, $text) {
  $hit = Find-Unique $snippet
  $sample = $hit.Paragraphs.Item(1)
  $sample.Range.InsertParagraphAfter() | Out-Null
  $para = $sample.Next()
  $body = $para.Range.Duplicate
  $body.MoveEnd($wdCharacter, -1) | Out-Null
  $body.Text = $text
  $para.Style = $sample.Style
  $para.Format.Alignment = $sample.Format.Alignment
  $para.Format.FirstLineIndent = $sample.Format.FirstLineIndent
  $para.Format.LeftIndent = $sample.Format.LeftIndent
  $para.Format.RightIndent = $sample.Format.RightIndent
  $para.Format.SpaceBefore = $sample.Format.SpaceBefore
  $para.Format.SpaceAfter = $sample.Format.SpaceAfter
  $para.Format.LineSpacingRule = $sample.Format.LineSpacingRule
  $para.Format.LineSpacing = $sample.Format.LineSpacing
  $para.Format.KeepTogether = $false
  $para.Format.KeepWithNext = $false
  $para.Format.PageBreakBefore = $false
  $para.Range.Font.Name = "Times New Roman"
  $para.Range.Font.Size = 14
  $para.Range.Font.Bold = $false
  $para.Range.Font.Italic = $false
  $para.Range.Font.Color = 0
  Write-Output ("p" + $para.Range.Information(3))
}

try {
  Add-After "а тело запроса, пароль и значение поля ввода в него не записываются." "Ключ проекта сверяется по хешу SHA-256, частота приема ограничена 600 запросами в минуту, а попытки входа – десятью в минуту с одного адреса [3]."
  Add-After "а не закрывается комментарием в отчете." "Порядок из таблицы 4.4 поэтому читается сверху вниз: ни одна поздняя проверка не отменяет раннюю, а пропуск этапа виден по невыполненному критерию выхода."
  $doc.Save()
  Write-Output "SAVED"
}
finally {
  if ($doc) { $doc.Close($true) }
  $word.Quit()
}
