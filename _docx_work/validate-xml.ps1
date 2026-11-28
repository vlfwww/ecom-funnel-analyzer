Add-Type -AssemblyName System.Xml
$doc = New-Object System.Xml.XmlDocument
$doc.Load("d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\extract\note-now\word\document.xml")
Write-Output ("ok " + $doc.DocumentElement.LocalName)
