$ErrorActionPreference = "Stop"
$path = "D:\ucheba\4 курс\КП\ecom-funnel-analyzer\Пояснительная_записка_3_опроцентовка.docx"
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
try {
  $doc = $word.Documents.Open($path, $false, $true)
  $pages = $doc.ComputeStatistics(2)
  Write-Output "PAGES $pages"
  $doc.Close($false)
} finally {
  $word.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
}
