$word = $null
$doc = $null
try {
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0
  $path = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\Пояснительная_записка.docx"
  $doc = $word.Documents.Open($path, $false, $true, $false)
  Write-Output ("opened paragraphs " + $doc.Paragraphs.Count)
  $doc.Close($false)
  Write-Output "closed"
} catch {
  Write-Output ("fail " + $_.Exception.Message)
} finally {
  if ($word -ne $null) { $word.Quit() }
}
