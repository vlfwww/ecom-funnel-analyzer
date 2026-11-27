$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer"
$src = Join-Path $root "_docx_work\note-before-docker.docx"
$backup = Join-Path $root "_docx_work\note-before-docker.docx"
$jsonPath = Join-Path $root "_docx_work\section5-replacements.json"
$out = Join-Path $root "_docx_work\note-docker.docx"
$utf8 = New-Object System.Text.UTF8Encoding $false
$data = [IO.File]::ReadAllText($jsonPath, $utf8) | ConvertFrom-Json

if (-not (Test-Path -LiteralPath $backup)) {
  Copy-Item -LiteralPath $src -Destination $backup
}

$zipIn = [System.IO.Compression.ZipFile]::OpenRead($src)
$reader = New-Object System.IO.StreamReader(($zipIn.GetEntry("word/document.xml")).Open(), $utf8)
$xml = $reader.ReadToEnd()
$reader.Close()
$zipIn.Dispose()

$doc = New-Object System.Xml.XmlDocument
$doc.PreserveWhitespace = $true
$doc.LoadXml($xml)
$nsUri = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
$ns = New-Object System.Xml.XmlNamespaceManager($doc.NameTable)
$ns.AddNamespace("w", $nsUri)

function Para-Text($p) {
  return (-join ($p.SelectNodes(".//w:t", $ns) | ForEach-Object { $_.InnerText })).Trim()
}

function Add-Run($rPr, [string]$text) {
  $r = $doc.CreateElement("w", "r", $nsUri)
  if ($rPr) { [void]$r.AppendChild($rPr) }
  $t = $doc.CreateElement("w", "t", $nsUri)
  $t.InnerText = $text
  [void]$r.AppendChild($t)
  return $r
}

function Set-ParaText($p, [string]$newText, [switch]$KeepFormat) {
  $first = $p.SelectSingleNode("./w:r", $ns)
  $firstText = ""
  $firstRPr = $null
  if ($first) {
    $firstText = -join ($first.SelectNodes("./w:t", $ns) | ForEach-Object { $_.InnerText })
    $node = $first.SelectSingleNode("./w:rPr", $ns)
    if ($node) { $firstRPr = $node.CloneNode($true) }
  }
  $boldPrefix = $false
  if (-not $KeepFormat -and $firstRPr -and $firstRPr.SelectSingleNode("./w:b", $ns) -and $firstText.Length -gt 0 -and $firstText.Length -le 16 -and $newText.StartsWith($firstText)) {
    $boldPrefix = $true
  }
  $courier = $null
  if (-not $KeepFormat) {
    foreach ($r in $p.SelectNodes("./w:r", $ns)) {
      $rPr = $r.SelectSingleNode("./w:rPr", $ns)
      if (-not $rPr) { continue }
      $fonts = $rPr.SelectSingleNode("./w:rFonts", $ns)
      if ($fonts -and $fonts.GetAttribute("w:ascii") -eq "Courier New" -and -not $rPr.SelectSingleNode("./w:i", $ns)) {
        $courier = $rPr.CloneNode($true)
        break
      }
    }
  }
  foreach ($child in @($p.ChildNodes)) {
    if ($child.LocalName -ne "pPr") { [void]$p.RemoveChild($child) }
  }
  if ($KeepFormat) {
    [void]$p.AppendChild((Add-Run $firstRPr $newText))
    return
  }
  if ($courier) {
    [void]$p.AppendChild((Add-Run $courier $newText))
    return
  }
  if ($boldPrefix) {
    [void]$p.AppendChild((Add-Run $firstRPr $firstText))
    $rest = $newText.Substring($firstText.Length)
    if ($rest.Length -gt 0) { [void]$p.AppendChild((Add-Run $null $rest)) }
    return
  }
  [void]$p.AppendChild((Add-Run $null $newText))
}

$paras = @($doc.SelectNodes("//w:p", $ns))
$courier = New-Object System.Collections.Generic.List[object]
$in = $false
foreach ($p in $paras) {
  $text = Para-Text $p
  if ($text.StartsWith("5.1.3 Из каталога")) { $in = $true }
  if ($text.StartsWith("5.1.9 ")) { break }
  if (-not $in) { continue }
  $font = $p.SelectSingleNode(".//w:rFonts", $ns)
  $ascii = if ($font) { $font.GetAttribute("w:ascii") } else { "" }
  if ($ascii -eq "Courier New" -and $text.Length -gt 0) { $courier.Add($p) }
}
if ($courier.Count -ne 19) { throw "Командных строк $($courier.Count), ожидалось 19" }

$delete = @(2, 7, 8, 10, 11, 12, 14, 15, 17, 18)
$keep = New-Object System.Collections.Generic.List[object]
for ($i = 0; $i -lt $courier.Count; $i++) {
  if ($delete -notcontains $i) { $keep.Add($courier[$i]) }
}
if ($keep.Count -ne $data.commands.Count) { throw "Осталось $($keep.Count) команд" }
foreach ($i in ($delete | Sort-Object -Descending)) {
  [void]$courier[$i].ParentNode.RemoveChild($courier[$i])
}
for ($i = 0; $i -lt $keep.Count; $i++) {
  Set-ParaText $keep[$i] ([string]$data.commands[$i])
}

foreach ($item in $data.paragraphs) {
  $hits = @()
  foreach ($p in $doc.SelectNodes("//w:p", $ns)) {
    if ((Para-Text $p).StartsWith([string]$item.prefix)) { $hits += $p }
  }
  if ($hits.Count -ne 1) { throw "Префикс [$($item.prefix)] найден $($hits.Count) раз" }
  Set-ParaText $hits[0] ([string]$item.text)
}

$table = $null
foreach ($tbl in $doc.SelectNodes("//w:tbl", $ns)) {
  $blob = -join ($tbl.SelectNodes(".//w:t", $ns) | ForEach-Object { $_.InnerText })
  if ($blob.Contains("Порт учебного запуска") -and $blob.Contains("5173")) { $table = $tbl; break }
}
if (-not $table) { throw "Таблица 5.1 не найдена" }

function Set-Cell($rowIndex, $colIndex, [string]$text) {
  $row = $table.SelectNodes("./w:tr", $ns)[$rowIndex]
  $cell = $row.SelectNodes("./w:tc", $ns)[$colIndex]
  $p = $cell.SelectSingleNode(".//w:p", $ns)
  Set-ParaText $p $text -KeepFormat
}
Set-Cell 1 2 "8080"
Set-Cell 1 3 "http://localhost:8080"
Set-Cell 2 2 "сеть Compose"
Set-Cell 2 3 "сервис server: healthy"
Set-Cell 3 2 "сеть Compose"
Set-Cell 3 3 "сервис ml-service: healthy"
Set-Cell 4 2 "сеть Compose"
Set-Cell 4 3 "сервис ai-service: healthy"
Set-Cell 5 1 "postgres"
Set-Cell 5 2 "5432 на 127.0.0.1"
Set-Cell 5 3 "сервис postgres: healthy"

Copy-Item -LiteralPath $src -Destination $out -Force
$zip = [System.IO.Compression.ZipFile]::Open($out, [System.IO.Compression.ZipArchiveMode]::Update)
$old = $zip.GetEntry("word/document.xml")
if ($old) { $old.Delete() }
$entry = $zip.CreateEntry("word/document.xml", [System.IO.Compression.CompressionLevel]::Optimal)
$stream = $entry.Open()
$settings = New-Object System.Xml.XmlWriterSettings
$settings.Encoding = $utf8
$settings.OmitXmlDeclaration = $false
$settings.Indent = $false
$settings.CloseOutput = $true
$writer = [System.Xml.XmlWriter]::Create($stream, $settings)
$doc.Save($writer)
$writer.Flush()
$writer.Close()
$stream.Close()
$zip.Dispose()

$check = [System.IO.Compression.ZipFile]::OpenRead($out)
$cr = New-Object System.IO.StreamReader(($check.GetEntry("word/document.xml")).Open(), $utf8)
$back = $cr.ReadToEnd()
$cr.Close()
$check.Dispose()
foreach ($needle in @(
  "docker compose up --build -d",
  "http://localhost:8080",
  "Node.js на компьютер не устанавливают",
  "Copy-Item .env.example .env"
)) {
  if ($back.IndexOf($needle) -lt 0) { throw "В документе нет: $needle" }
}
Copy-Item -LiteralPath $out -Destination (Join-Path $root "Пояснительная_записка.docx") -Force
Write-Output "PATCHED $($back.Length)"
