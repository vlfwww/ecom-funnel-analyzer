$ErrorActionPreference = "Stop"
$wdFindStop = 0
$wdCharacter = 1
$dst = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-edit.docx"
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$doc = $word.Documents.Open($dst)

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

function Add-After($snippet, $text) {
  $hit = Find-Unique $snippet
  $sample = $hit.Paragraphs.Item(1)
  $sample.Range.InsertParagraphAfter() | Out-Null
  $para = $sample.Next()
  $body = $para.Range.Duplicate
  $body.MoveEnd($wdCharacter, -1) | Out-Null
  $body.Text = $text
  Apply-Body $para $sample
  Write-Output ("p" + $para.Range.Information(3) + " | " + $snippet.Substring(0, 40))
}

try {
  Add-After "не открывала ни пароль, ни платежные реквизиты [3]." "Покупатель не открывает маршруты аналитики и администрирования: прямой переход возвращает его в магазин. Аналитик видит сессии, тепловую карту и помощника и не меняет заказы, товары и роли. Администратор выполняет эти действия только после подтверждения. Смена последней административной роли через интерфейс не выполняется, чтобы стенд не остался без учетной записи, которой можно назначить права [3]. Эти правила совпадают со строками таблицы 3.13 и не требуют отдельного контура для демонстрационного магазина. Журнал по-прежнему хранит факт вызова и код ответа, а тело запроса, пароль и значение поля ввода в него не записываются."
  Add-After "План приведен в таблице 4.5." "Между этапами нет перекрытия по смыслу проверки. Модульный этап отвечает за функции и формулы, интеграционный – за маршруты, транзакцию заказа и очередь заданий, этап модели – за пороги качества, сквозной – за путь покупателя и аналитика в интерфейсе. Нагрузка и защищенность не подменяют эти проверки: они подтверждают, что уже принятый набор выдерживает частоту пакетов и не открывает аналитику без роли. Если на приемке падает ранее зеленый кейс, исправление возвращается на тот этап, где кейс был введен, а не закрывается комментарием в отчете."
  $doc.Save()
  Write-Output "SAVED"
}
finally {
  if ($doc) { $doc.Close($true) }
  $word.Quit()
}
