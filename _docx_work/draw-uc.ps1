Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = "Stop"
$out = Join-Path $PSScriptRoot "uc-diagram.png"

$cases = @(
  @{ n = "UC-1"; t = "Зарегистрироваться"; who = "b" },
  @{ n = "UC-2"; t = "Войти в систему"; who = "all" },
  @{ n = "UC-3"; t = "Просматривать каталог и карточку товара"; who = "b" },
  @{ n = "UC-4"; t = "Управлять корзиной"; who = "b" },
  @{ n = "UC-5"; t = "Оформить заказ"; who = "b" },
  @{ n = "UC-6"; t = "Просматривать свои заказы"; who = "b" },
  @{ n = "UC-7"; t = "Редактировать профиль"; who = "all" },
  @{ n = "UC-8"; t = "Просматривать аналитику воронки"; who = "aa" },
  @{ n = "UC-9"; t = "Воспроизводить сессию"; who = "aa" },
  @{ n = "UC-10"; t = "Анализировать тепловую карту"; who = "aa" },
  @{ n = "UC-11"; t = "Обратиться к ИИ-помощнику"; who = "aa" },
  @{ n = "UC-12"; t = "Управлять товарами"; who = "d" },
  @{ n = "UC-13"; t = "Изменять статус заказа"; who = "d" },
  @{ n = "UC-14"; t = "Назначать роли пользователей"; who = "d" },
  @{ n = "UC-15"; t = "Менять пароль и тему"; who = "all" }
)

$W = 1280
$top = 78
$eh = 72
$gap = 14
$H = $top + $cases.Count * ($eh + $gap) + 36
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear([System.Drawing.Color]::White)

$pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(34, 36, 42)), 2
$thin = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(34, 36, 42)), 1.6
$fill = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(242, 242, 242))
$black = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(34, 36, 42))
$fontN = New-Object System.Drawing.Font "Arial", 15, ([System.Drawing.FontStyle]::Bold)
$fontT = New-Object System.Drawing.Font "Arial", 14
$fontA = New-Object System.Drawing.Font "Arial", 13
$fontS = New-Object System.Drawing.Font "Arial", 16, ([System.Drawing.FontStyle]::Bold)
$sf = New-Object System.Drawing.StringFormat
$sf.Alignment = [System.Drawing.StringAlignment]::Center
$sf.LineAlignment = [System.Drawing.StringAlignment]::Center

$boxX = 300
$boxW = 940
$boxY = 16
$boxH = $H - 32
$g.DrawRectangle($pen, $boxX, $boxY, $boxW, $boxH)
$title = "Программное средство оценки воронки"
$g.DrawString($title, $fontS, $black, (New-Object System.Drawing.RectangleF ($boxX + 10), 28, ($boxW - 20), 36), $sf)

$ell = @()
for ($i = 0; $i -lt $cases.Count; $i++) {
  $y = $top + $i * ($eh + $gap)
  $ell += @{ x = 390; y = $y; w = 760; h = $eh; cy = $y + $eh / 2; i = $i }
}

function ActorY([int[]]$idx) {
  $ys = $idx | ForEach-Object { $ell[$_].cy }
  return ($ys | Measure-Object -Average).Average
}

$actors = @(
  @{ name = "Покупатель"; y = $ell[3].cy; links = @(0, 1, 2, 3, 4, 5, 6, 14) },
  @{ name = "Аналитик"; y = $ell[8].cy; links = @(1, 6, 7, 8, 9, 10, 14) },
  @{ name = "Администратор"; y = $ell[12].cy; links = @(1, 6, 7, 8, 9, 10, 11, 12, 13, 14) }
)

foreach ($a in $actors) {
  $ax = 150
  foreach ($li in $a.links) {
    $g.DrawLine($thin, $ax, [single]$a.y, [single]$ell[$li].x, [single]$ell[$li].cy)
  }
}

function Draw-Actor($gx, $x, $y, $name) {
  $p = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(34, 36, 42)), 2.4
  $gx.DrawEllipse($p, ($x - 16), ($y - 78), 32, 32)
  $gx.DrawLine($p, $x, ($y - 46), $x, ($y - 8))
  $gx.DrawLine($p, ($x - 26), ($y - 28), ($x + 26), ($y - 28))
  $gx.DrawLine($p, $x, ($y - 8), ($x - 20), ($y + 28))
  $gx.DrawLine($p, $x, ($y - 8), ($x + 20), ($y + 28))
  $rect = New-Object System.Drawing.RectangleF (($x - 110), ($y + 34), 220, 28)
  $gx.DrawString($name, $fontA, $black, $rect, $sf)
  $p.Dispose()
}

for ($i = 0; $i -lt $cases.Count; $i++) {
  $e = $ell[$i]
  $g.FillEllipse($fill, $e.x, $e.y, $e.w, $e.h)
  $g.DrawEllipse($pen, $e.x, $e.y, $e.w, $e.h)
  $r1 = New-Object System.Drawing.RectangleF ($e.x + 12), ($e.y + 8), ($e.w - 24), 28
  $r2 = New-Object System.Drawing.RectangleF ($e.x + 12), ($e.y + 34), ($e.w - 24), 28
  $g.DrawString($cases[$i].n, $fontN, $black, $r1, $sf)
  $g.DrawString($cases[$i].t, $fontT, $black, $r2, $sf)
}

foreach ($a in $actors) {
  Draw-Actor $g 150 ([single]$a.y) $a.name
}

$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output "png $out $W x $H"
