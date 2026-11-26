$ErrorActionPreference = "Stop"
$path = "D:\ucheba\4 курс\КП\ecom-funnel-analyzer\Пояснительная_записка_3_опроцентовка.docx"
$out = "D:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\heading-pages.txt"
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$doc = $word.Documents.Open($path, $false, $true)
$sb = New-Object System.Text.StringBuilder
foreach ($p in $doc.Paragraphs) {
  $name = ""
  try { $name = [string]$p.Style.NameLocal } catch { continue }
  if ($name -notmatch "Заголовок|Heading|^1$|^2$") { continue }
  $text = ($p.Range.Text -replace "[\r\n\t]", " ").Trim()
  if ($text.Length -gt 90) { $text = $text.Substring(0, 90) }
  $page = $p.Range.Information(3)
  [void]$sb.AppendLine("$page`t$name`t$text")
}
[System.IO.File]::WriteAllText($out, $sb.ToString(), [System.Text.Encoding]::UTF8)
$doc.Close($false)
$word.Quit()
Write-Output "wrote $($sb.Length)"
