Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = "Stop"
$out = Join-Path $PSScriptRoot "logic-model.png"

$S = 2
$entities = @(
  @{ name = "Пользователь"; c = 0; r = 0; attrs = @("Код пользователя","Логин","Пароль","Роль","Имя","Фамилия","Почта","Телефон","Адрес","Фотография профиля","Дата регистрации") },
  @{ name = "Проект"; c = 1; r = 0; attrs = @("Код проекта","Код пользователя","Домен","Ключ трекера","Статус","Дата создания") },
  @{ name = "Тепловая карта"; c = 2; r = 0; attrs = @("Код карты","Код проекта","Адрес страницы","Тип карты","Снимок страницы","Дата создания") },
  @{ name = "Товар"; c = 0; r = 1; attrs = @("Код товара","Код проекта","Название","Цена","Остаток","Категория","Картинка","Дата создания","Дата архивации") },
  @{ name = "Сессия"; c = 1; r = 1; attrs = @("Код сессии","Код проекта","Код пользователя","Агент","Тип устройства","Начало","Окончание","Исход","Признак демонстрации") },
  @{ name = "Пакет телеметрии"; c = 2; r = 1; attrs = @("Код пакета","Код сессии","Номер пакета","События","Время приема") },
  @{ name = "Заказ"; c = 0; r = 2; attrs = @("Код заказа","Код сессии","Код пользователя","Сумма","Статус","Имя покупателя","Телефон","Адрес","Дата создания") },
  @{ name = "Строка заказа"; c = 1; r = 2; attrs = @("Код заказа","Код товара","Количество","Цена") },
  @{ name = "История статуса"; c = 2; r = 2; attrs = @("Код записи","Код заказа","Статус","Код пользователя","Дата изменения") },
  @{ name = "Признаки сессии"; c = 0; r = 3; attrs = @("Код сессии","Клики","Яростные клики","Мертвые клики","Время простоя","Глубина прокрутки","Длина пути курсора","Повторы полей","Шаг воронки","Дата обновления") },
  @{ name = "Результат скоринга"; c = 1; r = 3; attrs = @("Код результата","Код сессии","Индекс затруднений","Вероятность отказа","Версия модели","Статус","Дата расчета","Вклад признаков") },
  @{ name = "Задание скоринга"; c = 2; r = 3; attrs = @("Код задания","Код сессии","Состояние","Число попыток","Время следующей попытки") }
)

$links = @(
  @("Пользователь","Проект"),
  @("Пользователь","Сессия"),
  @("Пользователь","Заказ"),
  @("Пользователь","История статуса"),
  @("Проект","Товар"),
  @("Проект","Сессия"),
  @("Проект","Тепловая карта"),
  @("Сессия","Пакет телеметрии"),
  @("Сессия","Заказ"),
  @("Сессия","Признаки сессии"),
  @("Сессия","Результат скоринга"),
  @("Сессия","Задание скоринга"),
  @("Товар","Строка заказа"),
  @("Заказ","Строка заказа"),
  @("Заказ","История статуса")
)

$margin = 18 * $S
$gapX = 36 * $S
$gapY = 46 * $S
$boxW = 372 * $S
$titleH = 34 * $S
$lineH = 24 * $S
$padB = 10 * $S

$rowH = @(0, 0, 0, 0)
foreach ($e in $entities) {
  $h = $titleH + 8 * $S + ($e.attrs.Count * $lineH) + $padB
  if ($h -gt $rowH[$e.r]) { $rowH[$e.r] = $h }
}
$rowY = @(0, 0, 0, 0)
$y = $margin
for ($r = 0; $r -lt 4; $r++) {
  $rowY[$r] = $y
  $y += $rowH[$r] + $gapY
}
$W = $margin * 2 + $boxW * 3 + $gapX * 2
$H = $y - $gapY + $margin

foreach ($e in $entities) {
  $e.x = $margin + $e.c * ($boxW + $gapX)
  $e.y = $rowY[$e.r]
  $e.w = $boxW
  $e.h = $titleH + 8 * $S + ($e.attrs.Count * $lineH) + $padB
  $e.cx = $e.x + $e.w / 2
  $e.cy = $e.y + $e.h / 2
}

$byName = @{}
foreach ($e in $entities) { $byName[$e.name] = $e }

function BorderPoint($box, $tx, $ty) {
  $dx = $tx - $box.cx
  $dy = $ty - $box.cy
  if ([Math]::Abs($dx) -lt 0.01 -and [Math]::Abs($dy) -lt 0.01) {
    return @{ x = $box.cx; y = $box.cy }
  }
  $sx = 1000000.0
  $sy = 1000000.0
  if ([Math]::Abs($dx) -gt 0.01) { $sx = ($box.w / 2) / [Math]::Abs($dx) }
  if ([Math]::Abs($dy) -gt 0.01) { $sy = ($box.h / 2) / [Math]::Abs($dy) }
  $s = [Math]::Min($sx, $sy)
  return @{ x = $box.cx + $dx * $s; y = $box.cy + $dy * $s }
}

$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear([System.Drawing.Color]::White)

$pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::Black), (1.6 * $S)
$thin = New-Object System.Drawing.Pen ([System.Drawing.Color]::Black), (1.35 * $S)
$black = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::Black)
$fontT = New-Object System.Drawing.Font "Times New Roman", (13 * $S), ([System.Drawing.FontStyle]::Bold)
$fontA = New-Object System.Drawing.Font "Times New Roman", (12 * $S)
$sf = New-Object System.Drawing.StringFormat
$sf.Alignment = [System.Drawing.StringAlignment]::Center
$sf.LineAlignment = [System.Drawing.StringAlignment]::Center
$sfL = New-Object System.Drawing.StringFormat
$sfL.Alignment = [System.Drawing.StringAlignment]::Near
$sfL.LineAlignment = [System.Drawing.StringAlignment]::Center
$sfL.FormatFlags = [System.Drawing.StringFormatFlags]::NoWrap
$sfL.Trimming = [System.Drawing.StringTrimming]::None

function Pt([double]$x, [double]$y) { return @{ x = $x; y = $y } }
function MidRight($e) { Pt ($e.x + $e.w) ($e.y + $e.h / 2.0) }
function MidLeft($e) { Pt $e.x ($e.y + $e.h / 2.0) }
function MidTop($e) { Pt ($e.x + $e.w / 2.0) $e.y }
function MidBot($e) { Pt ($e.x + $e.w / 2.0) ($e.y + $e.h) }

$U = $byName["Пользователь"]
$P = $byName["Проект"]
$Hmap = $byName["Тепловая карта"]
$Tov = $byName["Товар"]
$Ses = $byName["Сессия"]
$Pak = $byName["Пакет телеметрии"]
$Zak = $byName["Заказ"]
$Str = $byName["Строка заказа"]
$Ist = $byName["История статуса"]
$Priz = $byName["Признаки сессии"]
$Rez = $byName["Результат скоринга"]
$Zad = $byName["Задание скоринга"]

$gL = $margin / 2.0
$gR = $W - $margin / 2.0
$g1 = $U.x + $boxW + $gapX / 2.0
$g2 = $P.x + $boxW + $gapX / 2.0
$h1 = $rowY[0] + $rowH[0] + $gapY / 2.0
$h2 = $rowY[1] + $rowH[1] + $gapY / 2.0
$h3 = $rowY[2] + $rowH[2] + $gapY / 2.0
$lane = 16 * $S

$routes = @(
  @( (MidRight $U), (Pt ($g1) (MidRight $U).y), (Pt $g1 (MidLeft $P).y), (MidLeft $P) ),
  @( (Pt ($U.x + $U.w) ($U.y + $U.h * 0.78)), (Pt ($g1 - $lane) ($U.y + $U.h * 0.78)), (Pt ($g1 - $lane) (MidLeft $Ses).y), (MidLeft $Ses) ),
  @( (MidLeft $U), (Pt $gL (MidLeft $U).y), (Pt $gL (MidLeft $Zak).y), (MidLeft $Zak) ),
  @( (Pt ($U.x + $U.w - 28 * $S) ($U.y + $U.h)), (Pt ($U.x + $U.w - 28 * $S) $h1), (Pt $gR $h1), (Pt $gR (MidRight $Ist).y), (MidRight $Ist) ),
  @( (MidBot $P), (Pt (MidBot $P).x $h1), (Pt ($Tov.x + $Tov.w - 36 * $S) $h1), (Pt ($Tov.x + $Tov.w - 36 * $S) $Tov.y) ),
  @( (MidBot $P), (MidTop $Ses) ),
  @( (MidRight $P), (Pt $g2 (MidRight $P).y), (Pt $g2 (MidLeft $Hmap).y), (MidLeft $Hmap) ),
  @( (MidRight $Ses), (Pt ($g2 - $lane) (MidRight $Ses).y), (Pt ($g2 - $lane) (MidLeft $Pak).y), (MidLeft $Pak) ),
  @( (Pt $Ses.x ($Ses.y + $Ses.h * 0.72)), (Pt ($g1) ($Ses.y + $Ses.h * 0.72)), (Pt $g1 (MidRight $Zak).y), (MidRight $Zak) ),
  @( (Pt $Ses.x ($Ses.y + $Ses.h * 0.88)), (Pt ($g1 + $lane) ($Ses.y + $Ses.h * 0.88)), (Pt ($g1 + $lane) (MidRight $Priz).y), (MidRight $Priz) ),
  @( (Pt ($Ses.x + $Ses.w) ($Ses.y + $Ses.h * 0.82)), (Pt ($g2 + $lane) ($Ses.y + $Ses.h * 0.82)), (Pt ($g2 + $lane) (MidRight $Rez).y), (MidRight $Rez) ),
  @( (Pt ($Ses.x + $Ses.w) ($Ses.y + $Ses.h * 0.62)), (Pt $g2 ($Ses.y + $Ses.h * 0.62)), (Pt $g2 (MidLeft $Zad).y), (MidLeft $Zad) ),
  @( (MidBot $Tov), (Pt (MidBot $Tov).x $h2), (Pt ($Str.x + 36 * $S) $h2), (Pt ($Str.x + 36 * $S) $Str.y) ),
  @( (MidRight $Zak), (Pt $g1 (MidRight $Zak).y), (Pt $g1 (MidLeft $Str).y), (MidLeft $Str) ),
  @( (MidBot $Zak), (Pt (MidBot $Zak).x $h3), (Pt (MidBot $Ist).x $h3), (MidBot $Ist) )
)

foreach ($route in $routes) {
  for ($i = 0; $i -lt $route.Count - 1; $i++) {
    $a = $route[$i]
    $b = $route[$i + 1]
    $g.DrawLine($thin, [single]$a.x, [single]$a.y, [single]$b.x, [single]$b.y)
  }
  $a = $route[$route.Count - 2]
  $b = $route[$route.Count - 1]
  $ang = [Math]::Atan2(($b.y - $a.y), ($b.x - $a.x))
  $len = 14 * $S
  $spread = 0.45
  $x1 = $b.x - $len * [Math]::Cos($ang - $spread)
  $y1 = $b.y - $len * [Math]::Sin($ang - $spread)
  $x2 = $b.x - $len * [Math]::Cos($ang + $spread)
  $y2 = $b.y - $len * [Math]::Sin($ang + $spread)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddPolygon(@(
    (New-Object System.Drawing.PointF ([single]$b.x), ([single]$b.y)),
    (New-Object System.Drawing.PointF ([single]$x1), ([single]$y1)),
    (New-Object System.Drawing.PointF ([single]$x2), ([single]$y2))
  ))
  $g.FillPath($black, $path)
  $path.Dispose()
}

foreach ($e in $entities) {
  $rect = New-Object System.Drawing.Rectangle $e.x, $e.y, $e.w, $e.h
  $g.FillRectangle([System.Drawing.Brushes]::White, $rect)
  $g.DrawRectangle($pen, $rect)
  $g.DrawLine($pen, $e.x, ($e.y + $titleH), ($e.x + $e.w), ($e.y + $titleH))
  $tr = New-Object System.Drawing.RectangleF $e.x, ($e.y + 1), $e.w, ($titleH - 2)
  $g.DrawString($e.name, $fontT, $black, $tr, $sf)
  for ($i = 0; $i -lt $e.attrs.Count; $i++) {
    $ay = $e.y + $titleH + 4 * $S + $i * $lineH
    $ar = New-Object System.Drawing.RectangleF ($e.x + 10 * $S), $ay, ($e.w - 16 * $S), $lineH
    $g.DrawString($e.attrs[$i], $fontA, $black, $ar, $sfL)
  }
}

$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output "png $out $W x $H"
