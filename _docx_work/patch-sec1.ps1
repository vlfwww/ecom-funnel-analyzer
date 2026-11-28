$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer"
$src = Join-Path $root "Пояснительная_записка.docx"
$backup = Join-Path $root "_docx_work\note-before-sec1.docx"
$jsonPath = Join-Path $root "_docx_work\sec1-replacements.json"
$utf8 = New-Object System.Text.UTF8Encoding $false

Copy-Item -LiteralPath $src -Destination $backup -Force

$data = [IO.File]::ReadAllText($jsonPath, [Text.Encoding]::UTF8) | ConvertFrom-Json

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
  return (-join ($p.SelectNodes(".//w:t", $ns) | ForEach-Object { $_.InnerText }))
}
function Norm([string]$s) {
  if ($null -eq $s) { return "" }
  return ($s -replace [char]160, " ")
}
function Has-Math($p) {
  foreach ($n in $p.SelectNodes(".//*")) {
    if ($n.LocalName -eq "oMath" -or $n.LocalName -eq "oMathPara") { return $true }
  }
  return $false
}
function Add-Run($rPr, [string]$text) {
  if ([string]::IsNullOrEmpty($text)) { return $null }
  $r = $doc.CreateElement("w", "r", $nsUri)
  if ($rPr) { [void]$r.AppendChild($rPr.CloneNode($true)) }
  $t = $doc.CreateElement("w", "t", $nsUri)
  if ($text.StartsWith(" ") -or $text.EndsWith(" ") -or $text.Contains("  ")) {
    [void]$t.SetAttribute("space", "http://www.w3.org/XML/1998/namespace", "preserve")
  }
  $t.InnerText = $text
  [void]$r.AppendChild($t)
  return $r
}
function Add-BodyRuns($p, $baseRPr, [string]$text) {
  if ([string]::IsNullOrEmpty($text)) { return }
  $italic = if ($baseRPr) { $baseRPr.CloneNode($true) } else { $doc.CreateElement("w", "rPr", $nsUri) }
  if (-not $italic.SelectSingleNode("./w:i", $ns)) {
    [void]$italic.AppendChild($doc.CreateElement("w", "i", $nsUri))
    [void]$italic.AppendChild($doc.CreateElement("w", "iCs", $nsUri))
  }
  $re = [regex]"[A-Za-z][A-Za-z0-9.+_/-]*"
  $idx = 0
  foreach ($m in $re.Matches($text)) {
    if ($m.Index -gt $idx) {
      $run = Add-Run $baseRPr $text.Substring($idx, $m.Index - $idx)
      if ($run) { [void]$p.AppendChild($run) }
    }
    $run = Add-Run $italic $m.Value
    if ($run) { [void]$p.AppendChild($run) }
    $idx = $m.Index + $m.Length
  }
  if ($idx -lt $text.Length) {
    $run = Add-Run $baseRPr $text.Substring($idx)
    if ($run) { [void]$p.AppendChild($run) }
  }
}

function Set-ParaText($p, [string]$newText) {
  $runs = @($p.SelectNodes("./w:r", $ns))
  $boldPrefix = ""
  $boldRPr = $null
  foreach ($r in $runs) {
    if ($r.SelectSingleNode("./w:rPr/w:b", $ns)) {
      $boldPrefix += -join ($r.SelectNodes("./w:t", $ns) | ForEach-Object { $_.InnerText })
      if (-not $boldRPr) {
        $node = $r.SelectSingleNode("./w:rPr", $ns)
        if ($node) { $boldRPr = $node.CloneNode($true) }
      }
    } else { break }
  }
  $normalRPr = $null
  foreach ($r in $runs) {
    if (-not $r.SelectSingleNode("./w:rPr/w:b", $ns)) {
      $node = $r.SelectSingleNode("./w:rPr", $ns)
      if ($node) { $normalRPr = $node.CloneNode($true) }
      break
    }
  }
  if (-not $normalRPr -and $runs.Count -gt 0) {
    $node = $runs[0].SelectSingleNode("./w:rPr", $ns)
    if ($node) { $normalRPr = $node.CloneNode($true) }
  }
  $isTable = $false
  if ($normalRPr -and $normalRPr.SelectSingleNode("./w:sz", $ns)) { $isTable = $true }
  if ($p.SelectSingleNode("./w:pPr/w:rPr/w:sz", $ns)) { $isTable = $true }
  if (-not $isTable -and $runs.Count -gt 0) {
    $firstPr = $runs[0].SelectSingleNode("./w:rPr", $ns)
    if ($firstPr -and $firstPr.SelectSingleNode("./w:sz", $ns)) { $isTable = $true; if (-not $normalRPr) { $normalRPr = $firstPr.CloneNode($true) } }
  }

  $old = Para-Text $p
  foreach ($child in @($p.ChildNodes)) {
    if ($child.LocalName -ne "pPr") { [void]$p.RemoveChild($child) }
  }

  if ($isTable) {
    $use = $normalRPr
    if (-not $use -and $boldRPr) { $use = $boldRPr }
    [void]$p.AppendChild((Add-Run $use $newText))
    return
  }

  $allBold = ($boldPrefix.Length -gt 0) -and ((Norm $boldPrefix) -eq (Norm $old))
  if ($allBold) {
    [void]$p.AppendChild((Add-Run $boldRPr $newText))
    return
  }
  if ($boldPrefix.Length -gt 0) {
    $normBold = Norm $boldPrefix
    $normNew = Norm $newText
    if (-not $normNew.StartsWith($normBold)) {
      throw "Жирный префикс не совпал [$normBold] для [$($normNew.Substring(0, [Math]::Min(50, $normNew.Length)))]"
    }
    [void]$p.AppendChild((Add-Run $boldRPr $boldPrefix))
    Add-BodyRuns $p $normalRPr $normNew.Substring($normBold.Length)
    return
  }
  Add-BodyRuns $p $normalRPr $newText
}

$allParas = @($doc.SelectNodes("//w:p", $ns))
$applied = 0
foreach ($item in $data) {
  $prefix = Norm ([string]$item.prefix)
  $hits = @()
  foreach ($p in $allParas) {
    $t = Norm (Para-Text $p)
    if ($t.StartsWith($prefix)) { $hits += $p }
  }
  if ($hits.Count -ne 1) {
    throw "Префикс [$prefix] найден $($hits.Count) раз"
  }
  Set-ParaText $hits[0] ([string]$item.text)
  $applied++
}

function Find-Table([string[]]$needles) {
  foreach ($tbl in $doc.SelectNodes("//w:tbl", $ns)) {
    $blob = -join ($tbl.SelectNodes(".//w:t", $ns) | ForEach-Object { $_.InnerText })
    $ok = $true
    foreach ($n in $needles) {
      if ($blob.IndexOf($n) -lt 0) { $ok = $false; break }
    }
    if ($ok) { return $tbl }
  }
  throw ("Таблица не найдена: " + ($needles -join " | "))
}
function Cell-Para($row, [int]$col) {
  $cell = $row.SelectNodes("./w:tc", $ns)[$col]
  return $cell.SelectSingleNode("./w:p", $ns)
}
function Set-MarkedCell($tbl, [string]$rowMarker, [int]$col, [string]$expected, [string]$value) {
  foreach ($row in $tbl.SelectNodes("./w:tr", $ns)) {
    $cells = @($row.SelectNodes("./w:tc", $ns))
    $first = Norm (Para-Text $cells[0])
    if ($first.StartsWith((Norm $rowMarker))) {
      $p = Cell-Para $row $col
      $cur = Norm (Para-Text $p)
      if ($cur -ne (Norm $expected)) { throw "Ячейка [$rowMarker] col $col = [$cur], ожидалось [$expected]" }
      Set-ParaText $p $value
      return
    }
  }
  throw "Строка не найдена: $rowMarker"
}

$fun = Find-Table @("F-01", "Идентификатор", "Компонент системы")
Set-MarkedCell $fun "F-03" 1 "Модуль аналитики (ML)" "Серверная часть"
Set-MarkedCell $fun "F-04" 1 "Модуль аналитики (ML)" "Интеллектуальный микросервис"

$cmp = Find-Table @("Проектируемое решение", "Hotjar", "Выгрузка отчетов")
Set-MarkedCell $cmp "Выгрузка отчетов" 4 "Да" "Нет"

function Section1-Text {
  $body = $doc.SelectSingleNode("//w:body", $ns)
  $collect = $false
  $sb = New-Object System.Text.StringBuilder
  foreach ($child in $body.ChildNodes) {
    $t = ""
    if ($child.LocalName -eq "p" -or $child.LocalName -eq "tbl") {
      $t = Norm (-join ($child.SelectNodes(".//w:t", $ns) | ForEach-Object { $_.InnerText }))
    }
    if (-not $collect -and $t.StartsWith("1 АНАЛИЗ ПРЕДМЕТНОЙ")) { $collect = $true }
    if ($collect -and $t.StartsWith("2 ИССЛЕДОВАНИЕ")) { break }
    if ($collect) { [void]$sb.AppendLine($t) }
  }
  return $sb.ToString()
}

$sec = Section1-Text
if ($sec.Length -lt 5000) { throw "Текст раздела 1 слишком короткий: $($sec.Length)" }
$banned = @(
  "Prisma",
  "Sequelize",
  "5000",
  "промокод",
  "heatmap.js",
  "монолит",
  "кластеризац",
  "Gradient",
  "без необходимости разворачивать",
  "обученной ML-модели",
  "LightGBM или CatBoost).",
  "градиентный бустинг на деревьях решений (CatBoost или LightGBM)."
)
foreach ($word in $banned) {
  if ($sec.IndexOf($word) -ge 0) { throw "В разделе 1 осталось: $word" }
}
foreach ($need in @(
  "TensorFlow.js",
  "изолированн",
  "индекс затруднений",
  "восьми",
  "помощник",
  "0,20",
  "Node.js 24",
  "Node.js 22",
  "React 19",
  "вклад признаков"
)) {
  if ($sec.IndexOf($need) -lt 0) { throw "В разделе 1 нет: $need" }
}

$out = $src
$zip = [System.IO.Compression.ZipFile]::Open($out, [System.IO.Compression.ZipArchiveMode]::Update)
$oldEntry = $zip.GetEntry("word/document.xml")
if ($oldEntry) { $oldEntry.Delete() }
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

Write-Output "PATCHED paragraphs=$applied section1=$($sec.Length)"
