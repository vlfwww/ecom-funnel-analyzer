$ErrorActionPreference = "Stop"
$src = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-edit.docx"
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$doc = $word.Documents.Open($src)
Write-Output ("tocs=" + $doc.TablesOfContents.Count)
Write-Output ("pages=" + $doc.ComputeStatistics(2))
$range = $doc.Content.Duplicate
$find = $range.Find
$find.ClearFormatting() | Out-Null
$find.Text = "пороговое тестирование модели."
$find.Wrap = 0
$find.Forward = $true
if ($find.Execute()) {
  $t = ($range.Paragraphs.Item(1).Range.Text -replace "[\r\n\a]", " ")
  Write-Output ("METHODS | " + $t.Trim())
}
$range2 = $doc.Content.Duplicate
$find2 = $range2.Find
$find2.ClearFormatting() | Out-Null
$find2.Text = "114 с."
$find2.Wrap = 0
if ($find2.Execute()) { Write-Output "HAS 114" } else { Write-Output "NO 114" }
if ($doc.TablesOfContents.Count -ge 1) {
  $doc.TablesOfContents.Item(1).UpdatePageNumbers()
  Write-Output "TOC_PAGES_UPDATED"
}
$doc.Save()
$doc.Close($true)
$word.Quit()
Write-Output "DONE"
