$ErrorActionPreference = "Stop"
$wdCollapseStart = 1
$src = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-renumber.docx"
$dst = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-com-test.docx"
Copy-Item -LiteralPath $src -Destination $dst -Force
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$doc = $word.Documents.Open($dst)
try {
  $rng = $doc.Content
  $rng.Find.ClearFormatting()
  $rng.Find.Text = "На рисунке 3.4 представлено размещение компонентов"
  $rng.Find.Forward = $true
  $rng.Find.Wrap = 0
  if (-not $rng.Find.Execute()) { throw "anchor missing" }
  $para = $rng.Paragraphs.Item(1).Range
  $start = $para.Duplicate
  $start.Collapse($wdCollapseStart)
  $start.InsertBefore("Проверка вставки абзаца перед рисунком размещения.`r")
  $newPara = $start.Paragraphs.Item(1)
  Write-Host ("ALIGN=" + $newPara.Format.Alignment + " INDENT=" + $newPara.Format.FirstLineIndent + " FONT=" + $newPara.Range.Font.Name + " SIZE=" + $newPara.Range.Font.Size)
  $imgParaStart = $para.Duplicate
  $imgParaStart.Collapse($wdCollapseStart)
  $imgParaStart.InsertBefore("`r")
  $imgPara = $imgParaStart.Paragraphs.Item(1)
  $imgPara.Format.Alignment = 1
  $imgPara.Format.FirstLineIndent = 0
  $picRange = $imgPara.Range.Duplicate
  $picRange.Collapse($wdCollapseStart)
  $img = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\c4\c4-context.png"
  $shape = $doc.InlineShapes.AddPicture($img, $false, $true, $picRange)
  $shape.LockAspectRatio = $true
  $shape.Width = 462
  Write-Host ("PIC_W=" + $shape.Width + " PIC_H=" + $shape.Height)
  $doc.Save()
  Write-Host "SAVED"
} finally {
  $doc.Close($false)
  if ($word.Documents.Count -eq 0) { $word.Quit() }
}
