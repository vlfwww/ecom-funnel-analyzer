$ErrorActionPreference = "Stop"
$root = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer"
$src = Join-Path $root "Пояснительная_записка.docx"
$backup = Join-Path $root "_docx_work\note-before-listing.docx"
$logPath = Join-Path $root "_docx_work\listing-log.txt"
Copy-Item -LiteralPath $src -Destination $backup -Force

$utf8 = New-Object System.Text.UTF8Encoding $false
$log = New-Object System.Text.StringBuilder
function Log([string]$m) {
  [void]$log.AppendLine($m)
  Write-Host $m
}

function Read-Lines([string]$rel) {
  $path = Join-Path $root ($rel -replace "/", "\")
  $lines = [System.IO.File]::ReadAllLines($path, $utf8)
  if ($lines.Length -gt 0 -and $lines[0].Length -gt 0 -and [int]$lines[0][0] -eq 0xFEFF) {
    $lines[0] = $lines[0].Substring(1)
  }
  return ,$lines
}

function Get-CodeLines([string]$rel, [string]$spec) {
  $all = Read-Lines $rel
  $out = New-Object System.Collections.Generic.List[string]
  $first = $true
  foreach ($part in $spec.Split(",")) {
    $ab = $part.Split("-")
    $from = [int]$ab[0]
    $to = [int]$ab[1]
    if ($to -gt $all.Length) { $to = $all.Length }
    if ($from -lt 1) { $from = 1 }
    if (-not $first) { $out.Add("") }
    $first = $false
    for ($i = $from; $i -le $to; $i++) { $out.Add([string]$all[$i - 1]) }
  }
  while ($out.Count -gt 0 -and $out[$out.Count - 1] -eq "") { $out.RemoveAt($out.Count - 1) }
  while ($out.Count -gt 0 -and $out[0] -eq "") { $out.RemoveAt(0) }
  return $out.ToArray()
}

$fileWord = ([string][char]0x0424) + [char]0x0430 + [char]0x0439 + [char]0x043B

$core = @(
  @{ rel = "tracker/src/detectors.js"; spec = "1-9999" },
  @{ rel = "server/src/features.js"; spec = "1-9999" },
  @{ rel = "server/src/workers/scoring.js"; spec = "10-40,115-177" },
  @{ rel = "ml-service/src/model.js"; spec = "1-9999" },
  @{ rel = "ml-service/src/vector.js"; spec = "1-9999" },
  @{ rel = "server/src/controllers/collectController.js"; spec = "1-9999" },
  @{ rel = "server/src/schema.js"; spec = "1-9999" },
  @{ rel = "server/src/breaker.js"; spec = "1-9999" },
  @{ rel = "server/src/heatmap.js"; spec = "1-9999" }
)
$optional = @(
  @{ rel = "ml-service/src/index.js"; spec = "25-29,37-86" },
  @{ rel = "tracker/src/index.js"; spec = "53-155" },
  @{ rel = "server/src/middleware/auth.js"; spec = "1-9999" },
  @{ rel = "server/src/services/ScoringClient.js"; spec = "1-9999" },
  @{ rel = "server/src/controllers/sessionController.js"; spec = "137-218" }
)

function Visual-Count($lines) {
  $n = 0
  foreach ($line in $lines) {
    $len = $line.Length
    $n += [Math]::Max(1, [Math]::Ceiling([Math]::Max($len, 1) / 71.0))
  }
  return $n
}

$wdCollapseStart = 1
$wdCollapseEnd = 0
$wdFindStop = 0

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$word.ScreenUpdating = $false
$doc = $null
$saved = $false
try {
  $doc = $word.Documents.Open($src)
  $oldPages = $doc.ComputeStatistics(2)
  Log "OLD_PAGES $oldPages"

  function Find-ByStyle($doc, [string]$snippet, [string]$styleLike) {
    $rng = $doc.Content
    $rng.Find.ClearFormatting()
    $rng.Find.Text = $snippet
    $rng.Find.Forward = $true
    $rng.Find.Wrap = $wdFindStop
    $rng.Find.MatchCase = $false
    while ($rng.Find.Execute()) {
      $p = $rng.Paragraphs.Item(1)
      $style = [string]$p.Style.NameLocal
      if ($style.StartsWith($styleLike)) { return $p }
      $rng.Collapse($wdCollapseEnd) | Out-Null
    }
    return $null
  }

  $heading = Find-ByStyle $doc "ТЕКСТ ПРОГРАММЫ" "Заголовок"
  if (-not $heading) { throw "Appendix B heading not found" }
  $ved = Find-ByStyle $doc "ВЕДОМОСТЬ КУРСОВОГО" "Заголовок"
  if (-not $ved) { throw "Appendix V heading not found" }
  $bPage0 = $heading.Range.Information(3)
  $vPage0 = $ved.Range.Information(3)
  Log "BEFORE B=$bPage0 V=$vPage0 next=$($heading.Next().Range.Text.Substring(0, [Math]::Min(40, $heading.Next().Range.Text.Length)) -replace '[^\x20-\x7E]', '?')"

  $normal = $doc.Styles.Item(-1)

  function Apply-RunFont($range, [string]$name, [double]$size) {
    $range.Font.Name = $name
    $range.Font.NameAscii = $name
    $range.Font.NameOther = $name
    $range.Font.NameBi = $name
    $range.Font.Size = $size
    $range.Font.Bold = $false
    $range.Font.Italic = $false
    $range.Font.Color = 0
  }

  function Set-Body($p, [string]$text) {
    $p.Style = $normal
    $p.Format.PageBreakBefore = $false
    $p.Format.KeepTogether = $false
    $p.Format.KeepWithNext = $false
    $body = $p.Range.Duplicate
    $body.MoveEnd(1, -1) | Out-Null
    $body.Text = $text
    Apply-RunFont $p.Range "Times New Roman" 14
    $p.Format.Alignment = 3
    $p.Format.FirstLineIndent = 35.45
    $p.Format.LeftIndent = 0
    $p.Format.RightIndent = 0
    $p.Format.SpaceBefore = 0
    $p.Format.SpaceAfter = 0
    $p.Format.LineSpacingRule = 0
    $p.Format.LineSpacing = 12
  }

  function Set-Empty($p) {
    $p.Style = $normal
    $p.Format.PageBreakBefore = $false
    $p.Format.KeepTogether = $false
    $p.Format.KeepWithNext = $false
    Apply-RunFont $p.Range "Times New Roman" 14
    $p.Format.Alignment = 3
    $p.Format.FirstLineIndent = 35.45
    $p.Format.LeftIndent = 0
    $p.Format.RightIndent = 0
    $p.Format.SpaceBefore = 0
    $p.Format.SpaceAfter = 0
    $p.Format.LineSpacingRule = 0
    $p.Format.LineSpacing = 12
  }

  function Set-Code($p, [string]$text) {
    $p.Style = $normal
    $p.Format.PageBreakBefore = $false
    $p.Format.KeepTogether = $false
    $p.Format.KeepWithNext = $false
    $body = $p.Range.Duplicate
    $body.MoveEnd(1, -1) | Out-Null
    $body.Text = $text
    Apply-RunFont $p.Range "Courier New" 10
    $p.Format.Alignment = 0
    $p.Format.FirstLineIndent = 0
    $p.Format.LeftIndent = 35.45
    $p.Format.RightIndent = 0
    $p.Format.SpaceBefore = 0
    $p.Format.SpaceAfter = 0
    $p.Format.LineSpacingRule = 0
    $p.Format.LineSpacing = 12
  }

  function Add-After($anchor, [string]$kind, [string]$text) {
    $anchor.Range.InsertParagraphAfter() | Out-Null
    $p = $anchor.Next()
    if ($kind -eq "code") { Set-Code $p $text }
    elseif ($kind -eq "file") { Set-Body $p $text }
    else { Set-Empty $p }
    return $p
  }

  function Add-Block($anchor, $block) {
    $lines = Get-CodeLines $block.rel $block.spec
    $p = Add-After $anchor "file" ($fileWord + " " + $block.rel)
    $p = Add-After $p "empty" ""
    foreach ($line in $lines) {
      $p = Add-After $p "code" $line
    }
    $p = Add-After $p "empty" ""
    return $p
  }

  function Listing-Pages($heading, $doc) {
    $doc.Repaginate()
    $b = $heading.Range.Information(3)
    $v = (Find-ByStyle $doc "ВЕДОМОСТЬ КУРСОВОГО" "Заголовок").Range.Information(3)
    return @{ pages = ($v - $b); b = $b; v = $v }
  }

  $cursor = $heading
  $cursor = Add-After $cursor "empty" ""
  $included = @()
  foreach ($block in ($core + $optional)) {
    $vis = Visual-Count (Get-CodeLines $block.rel $block.spec)
    $keep = $cursor
    $beforeStart = $keep.Range.End
    $cursor = Add-Block $keep $block
    $m = Listing-Pages $heading $doc
    if ($m.pages -gt 10) {
      $vNow = Find-ByStyle $doc "ВЕДОМОСТЬ КУРСОВОГО" "Заголовок"
      $del = $doc.Range($beforeStart, $vNow.Range.Start)
      $del.Delete() | Out-Null
      $cursor = $keep
      Log ("SKIP " + $block.rel + " vis=$vis wouldBe=$($m.pages)")
    } else {
      $included += $block.rel
      Log ("KEEP " + $block.rel + " vis=$vis listingPages=$($m.pages)")
    }
  }

  $m = Listing-Pages $heading $doc
  Log ("FINAL listingPages=$($m.pages) B=$($m.b) V=$($m.v) included=$($included -join ' | ')")
  if ($m.pages -lt 1 -or $m.pages -gt 10) { throw "Bad listing page count $($m.pages)" }

  $check = $heading.Next()
  for ($i = 0; $i -lt 6 -and $check; $i++) {
    $t = $check.Range.Text -replace "[\r\n\a]", ""
    if ($t.Length -gt 70) { $t = $t.Substring(0, 70) }
    $f = $check.Range.Font
    Log ("SAMPLE font=$($f.Name)/$($f.Size) al=$($check.Format.Alignment) ind=$([math]::Round($check.Format.FirstLineIndent,2)) left=$([math]::Round($check.Format.LeftIndent,2)) | $t")
    $check = $check.Next()
  }

  $doc.Save()
  $saved = $true
  Log "SAVED_LISTING"

  $tocB = Find-ByStyle $doc "ТЕКСТ ПРОГРАММЫ" "Оглавление"
  $tocV = Find-ByStyle $doc "ВЕДОМОСТЬ КУРСОВОГО" "Оглавление"
  if ($tocB -and $tocV) {
    $bText = $tocB.Range.Duplicate
    $bText.MoveEnd(1, -1) | Out-Null
    $vText = $tocV.Range.Duplicate
    $vText.MoveEnd(1, -1) | Out-Null
    $bStr = $bText.Text
    $vStr = $vText.Text
    Log ("TOC_B [$bStr]")
    Log ("TOC_V [$vStr]")
    if ($bStr -match '(\d+)\s*$' -and $vStr -match '(\d+)\s*$') {
      $bNum = [int]$Matches[1]
      # re-match V because Matches was overwritten... do it explicitly
      [void]($bStr -match '(\d+)\s*$')
      $bNum = [int]$Matches[1]
      [void]($vStr -match '(\d+)\s*$')
      $vNum = [int]$Matches[1]
      $newV = $bNum + $m.pages
      Log "TOC numbers B=$bNum V=$vNum newV=$newV"
      if ($newV -ne $vNum) {
        $plain = $vText.Text
        $updated = [regex]::Replace($plain, '\d+\s*$', [string]$newV)
        Log ("TOC replace [$plain] -> [$updated]")
        try {
          $vText.Text = $updated
          $vText.Font.Name = "Times New Roman"
          $vText.Font.NameAscii = "Times New Roman"
          $vText.Font.Size = 14
          $vText.Font.Bold = $false
          Log "TOC_V updated to $newV"
        } catch {
          Log ("TOC_ERROR " + $_.Exception.Message)
        }
      }
    }
  } else {
    Log "TOC entries not found, skipped"
  }

  $newPages = $doc.ComputeStatistics(2)
  $delta = $newPages - $oldPages
  Log "NEW_PAGES $newPages DELTA $delta"

  function Update-PageCount($doc, [string]$snippet, [int]$oldPages, [int]$newPages) {
    $rng = $doc.Content
    $rng.Find.ClearFormatting()
    $rng.Find.Text = $snippet
    $rng.Find.Forward = $true
    $rng.Find.Wrap = $wdFindStop
    $rng.Find.MatchCase = $false
    $n = 0
    while ($rng.Find.Execute()) {
      $n++
      $p = $rng.Paragraphs.Item(1)
      $body = $p.Range.Duplicate
      $body.MoveEnd(1, -1) | Out-Null
      $t = $body.Text
      Log ("PAGECOUNT_HIT $snippet :: $t")
      $matches = [regex]::Matches($t, '(\d+)\s*с\.')
      foreach ($mm in $matches) {
        $num = [int]$mm.Groups[1].Value
        if ([Math]::Abs($num - $oldPages) -le 5) {
          $abs = $body.Start + $mm.Groups[1].Index
          $nr = $doc.Range($abs, $abs + $mm.Groups[1].Length)
          if ($nr.Text -ne $num.ToString()) { Log "SKIP mismatch [$($nr.Text)]"; continue }
          $nr.Text = $newPages.ToString()
          $nr.Font.Name = "Times New Roman"
          $nr.Font.Size = 14
          Log "PAGECOUNT $num -> $newPages"
        } else {
          Log "PAGECOUNT leave $num (not near $oldPages)"
        }
      }
      if ($n -ge 4) { break }
      $rng.Collapse($wdCollapseEnd) | Out-Null
    }
  }
  if ($delta -ne 0) {
    try {
      Update-PageCount $doc "Пояснительная записка" $oldPages $newPages
      Update-PageCount $doc "Концевая" $oldPages $newPages
    } catch {
      Log ("PAGECOUNT_ERROR " + $_.Exception.Message)
    }
  }

  $doc.Save()
  Log "SAVED"
}
catch {
  Log ("ERROR " + $_.Exception.Message)
  if ($doc) { $doc.Close($false) | Out-Null; $doc = $null }
  throw
}
finally {
  if ($doc) { $doc.Close($(if ($saved) { $true } else { $false })) | Out-Null }
  if ($word) {
    $word.NormalTemplate.Saved = $true
    $word.Quit() | Out-Null
  }
  [System.IO.File]::WriteAllText($logPath, $log.ToString(), $utf8)
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
}
