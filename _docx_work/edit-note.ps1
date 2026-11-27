$ErrorActionPreference = "Stop"
$wdFindStop = 0
$wdCollapseStart = 1
$wdCharacter = 1
$wdWithInTable = 12
$wdActiveEndPageNumber = 3

$dst = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-edit.docx"
$img = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\figure-3-13.png"

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$word.ScreenUpdating = $false
$doc = $word.Documents.Open($dst)

function Plain($range) {
  $s = $range.Text -replace [char]160, " " -replace "[\r\n\a\t]", " "
  return ($s -replace " +", " ").Trim()
}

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

function Apply-Body($para, $sample) {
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
}

function Set-ParaText($para, $text, $sample) {
  $body = $para.Range.Duplicate
  $body.MoveEnd($wdCharacter, -1) | Out-Null
  $body.Text = $text
  Apply-Body $para $sample
}

function Add-After($snippet, [string[]]$paragraphs) {
  $hit = Find-Unique $snippet
  $sample = $hit.Paragraphs.Item(1)
  $para = $sample
  foreach ($text in $paragraphs) {
    $para.Range.InsertParagraphAfter() | Out-Null
    $para = $para.Next()
    Set-ParaText $para $text $sample
  }
  $page = $para.Range.Information($wdActiveEndPageNumber)
  Write-Output ("AFTER p{0} | {1}" -f $page, $snippet.Substring(0, [Math]::Min(48, $snippet.Length)))
}

function Add-Before($snippet, [string[]]$paragraphs) {
  $hit = Find-Unique $snippet
  $sample = $hit.Paragraphs.Item(1)
  $anchor = $sample
  foreach ($text in $paragraphs) {
    $anchor.Range.InsertParagraphBefore() | Out-Null
    $para = $anchor.Previous()
    Set-ParaText $para $text $sample
  }
  Write-Output ("BEFORE | {0}" -f $snippet.Substring(0, [Math]::Min(48, $snippet.Length)))
}

function Cite-End($snippet, $cited) {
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
  $chosen = $null
  foreach ($hit in $hits) {
    $inTable = $false
    try { $inTable = [bool]$hit.Information($wdWithInTable) } catch { $inTable = $false }
    if (-not $inTable) { $chosen = $hit; break }
  }
  if ($null -eq $chosen) {
    Write-Output ("SKIP-TABLE | {0}" -f $snippet.Substring(0, [Math]::Min(50, $snippet.Length)))
    return
  }
  $chosen.Text = $cited
  Write-Output ("CITE | {0}" -f $cited.Substring(0, [Math]::Min(70, $cited.Length)))
}

try {
  Add-After "осуществляются из командной строки без интегрированных средств разработки." @(
    "В сквозных тестах клиент открывается в браузере на ширинах окна из подраздела 3.5, то есть интерфейс проверяется тем же клиентом на React, которым пользуется покупатель [8]. Интеграционные тесты пишут в базу efa_test, чтобы не затереть демонстрационные сессии рабочей базы [9]. Интеллектуальный узел при этом заменяется заглушкой с успешным ответом, отказом и задержкой: контракт и резервный режим проверяются без обучения модели [10]."
  )

  Add-Before "Тактический тест-план связывает функции программного средства" @(
    "Следующий этап таблицы 4.4 не начинается, пока не выполнен критерий выхода предыдущего. Для модульных тестов это покрытие ключевых модулей не ниже 80 %, для модели – целевые значения таблицы 4.10, для нагрузки и защищенности – требования PER-1…PER-3 и отсутствие уязвимостей высокого и среднего уровней. Повтор набора на этапе приемки подтверждает, что исправление не вернуло уже закрытый дефект."
  )

  Add-After "условия перехода к следующему." @(
    "Сбор телеметрии и маскирование полей закрыты тремя видами тестов: модульным для детектора и буфера, интеграционным для пакета с немаскированным значением и сквозным для страницы оплаты [3]. Прогноз отказа связан и с подготовкой вектора, и с контрактом интеллектуального узла, и с валидацией модели [10]. Ведение заказов проверяется интеграционно и сквозным сценарием, без отдельного набора на каждый уровень."
  )

  Add-After "результат запуска напрямую сопоставляется с кейсом." @(
    "Высокий приоритет в таблице 4.6 у кейсов, где ошибка нарушает требование безопасности или целостности: маскирование номера карты, код 422 на немаскированный пакет и сохранение индекса затруднений при отказе модели [3]. Кейс MT-10 проверяет свойство, а не конкретное число: при росте числа повторных кликов и неизменных остальных признаках вероятность отказа не убывает [10]."
  )

  Cite-End "не сохраняются тела запросов, пароли и значения полей ввода." "не сохраняются тела запросов, пароли и значения полей ввода [3]."
  Cite-End "за стабильность модели во времени." "за стабильность модели во времени [10]."
  Cite-End "без интегрированных средств разработки." "без интегрированных средств разработки [9]."
  Cite-End "сбора качественной обратной связи." "сбора качественной обратной связи [11]."
  Cite-End "метрик пользовательской фрустрации (Friction Score)." "метрик пользовательской фрустрации (Friction Score) [12]."
  Cite-End "группировки сессий и поиска аномалий." "группировки сессий и поиска аномалий [13]."
  Cite-End "такими как GDPR)." "такими как GDPR) [3]."
  Cite-End "нотации BPMN 2.0 (состояние «TO-BE») представлена на рисунке 2.2." "нотации BPMN 2.0 (состояние «TO-BE») представлена на рисунке 2.2 [4]."
  Cite-End "а её описание представлено в таблице 2.4." "а её описание представлено в таблице 2.4 [5]."
  Cite-End "асинхронной среды Node.js." "асинхронной среды Node.js [6]."
  Cite-End "поддерживать отдельные микросервисы." "поддерживать отдельные микросервисы [10]."
  Cite-End "обеспечивает надежное хранение информации." "обеспечивает надежное хранение информации [9]."

  Add-After "пороговое тестирование модели." @(
    "Пояснительная записка оформлена по положению о курсовом проектировании [1] и СТП 01-2024 [2]."
  )

  $doc.Save()
  Write-Output "SAVED"
}
finally {
  if ($doc) { $doc.Close($true) }
  $word.Quit()
}
