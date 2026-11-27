$ErrorActionPreference = "Stop"
$wdCollapseStart = 1
$src = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-renumber.docx"
$dst = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\note-final.docx"
Copy-Item -LiteralPath $src -Destination $dst -Force

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$word.ScreenUpdating = $false
$doc = $word.Documents.Open($dst)

function Find-Paragraph($doc, $text) {
  $rng = $doc.Content
  $rng.Find.ClearFormatting()
  $rng.Find.Text = $text
  $rng.Find.Forward = $true
  $rng.Find.Wrap = 0
  $rng.Find.MatchCase = $false
  if (-not $rng.Find.Execute()) { throw "Не найдено: $text" }
  return $rng.Paragraphs.Item(1).Range
}

function Set-HeadingNumber($doc, $anchor, $chars, $expected, $replacement) {
  $para = Find-Paragraph $doc $anchor
  $head = $para.Duplicate
  $head.Collapse(1)
  $head.MoveEnd(1, $chars) | Out-Null
  $got = $head.Text
  if ($got -ne $expected) { throw "Ожидалось [$expected], получено [$got] перед $anchor" }
  $head.Text = $replacement
  Write-Host "NUM $expected -> $replacement"
}

function Insert-BlockBeforeRange($doc, $para, $items) {
  for ($i = $items.Count - 1; $i -ge 0; $i--) {
    $item = $items[$i]
    $start = $para.Duplicate
    $start.Collapse($wdCollapseStart)
    if ($item.type -eq "image") {
      $start.InsertBefore("`r")
      $p = $start.Paragraphs.Item(1)
      $p.Format.Alignment = 1
      $p.Format.FirstLineIndent = 0
      $p.Format.KeepWithNext = $true
      $picRange = $p.Range.Duplicate
      $picRange.Collapse($wdCollapseStart)
      $shape = $doc.InlineShapes.AddPicture($item.path, $false, $true, $picRange)
      $shape.LockAspectRatio = $true
      $shape.Width = 462
    } else {
      $text = $item.text
      if ($null -eq $text) { $text = "" }
      $start.InsertBefore($text + "`r")
      $p = $start.Paragraphs.Item(1)
      if ($item.type -eq "code") {
        $p.Range.Font.Name = "Courier New"
        $p.Range.Font.Size = 10
        $p.Range.Font.Italic = $false
        $p.Range.Font.Bold = $false
        $p.Format.FirstLineIndent = 0
        $p.Format.LeftIndent = 0
        $p.Format.Alignment = 0
        $p.Format.SpaceBefore = 0
        $p.Format.SpaceAfter = 0
        $p.Format.KeepTogether = $true
        $p.Format.KeepWithNext = $true
      } elseif ($item.type -eq "caption") {
        $p.Format.Alignment = 1
        $p.Format.FirstLineIndent = 0
        $p.Range.Font.Name = "Times New Roman"
        $p.Range.Font.Size = 14
        $p.Range.Font.Italic = $false
        $p.Range.Font.Bold = $false
      } elseif ($item.type -eq "empty") {
        $p.Format.FirstLineIndent = 0
        $p.Format.SpaceBefore = 0
        $p.Format.SpaceAfter = 0
      }
    }
  }
}

function Insert-BlockBefore($doc, $anchor, $items) {
  $para = Find-Paragraph $doc $anchor
  Insert-BlockBeforeRange $doc $para $items
  Write-Host "BEFORE $anchor"
}

function Insert-BlockAfter($doc, $anchor, $items) {
  $para = Find-Paragraph $doc $anchor
  $next = $para.Paragraphs.Item(1).Next()
  if ($null -eq $next) { throw "Нет следующего абзаца после $anchor" }
  Insert-BlockBeforeRange $doc $next.Range $items
  Write-Host "AFTER $anchor"
}

function B($text) { return @{ type = "body"; text = $text } }
function C($text) { return @{ type = "caption"; text = $text } }
function E { return @{ type = "empty"; text = "" } }
function P($path) { return @{ type = "image"; path = $path } }
function K($text) { return @{ type = "code"; text = $text } }

$img1 = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\c4\c4-context.png"
$img2 = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\c4\c4-container.png"
$img3 = "d:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\c4\c4-component.png"

try {
  Set-HeadingNumber $doc "Взаимодействие компонентов при обработке сессии" 6 "3.1.3 " "3.1.4 "
  Set-HeadingNumber $doc "Архитектурные паттерны интеграции интеллектуального компонента. Для надежной" 5 "3.1.2" "3.1.3"

  Insert-BlockBefore $doc "Распределение компонентов по узлам, технологии их реализации" @(
    (B "Базовая инфраструктура построена в клиент-серверном стиле: представление отделено от прикладной логики и от данных. Прикладная логика собрана на серверном узле и принимает поток коротких запросов событийно. Интеллектуальная часть вынесена в отдельный микросервис, поэтому серверная часть не содержит кода инференса и обращается к модели только через адаптер. Отказ прогноза при этом не останавливает прием и хранение телеметрии.")
  )

  $c4 = @(
    (B "3.1.2 Архитектурные решения в нотации C4. Состав и связи программного средства описаны моделью C4. По методическим рекомендациям достаточно первых трех уровней: контекстного, контейнерного и компонентного. Четвертый, кодовый уровень для интеграционного контура приведен листингом в подразделе 3.4. Человек и программная система показаны темно-синим, внешняя система — серым, контейнер — синим, компонент — голубым, база данных — цилиндром, граница системы или контейнера — пунктиром.")
    (B "На рисунке 3.1 показан контекстный уровень: программное средство как одна система и те, кто с ней взаимодействует.")
    (E)
    (P $img1)
    (E)
    (C "Рисунок 3.1 – Контекстный уровень модели C4")
    (E)
    (B "Покупатель пользуется демонстрационным магазином и тем самым порождает события поведения. Аналитик просматривает сессии, тепловые карты и результат прогноза. Администратор ведет учетные записи, товары и заказы. Единственная внешняя система — языковая модель провайдера. Ее вызывает только сервис помощника и только если заданы адрес и ключ. Без этой настройки помощник отвечает по агрегатам локально, а прогнозирование отказа от языковой модели не зависит.")
    (B "На рисунке 3.2 система раскрыта до контейнеров: отдельно запускаемых приложений и хранилища внутри границы программного средства.")
    (E)
    (P $img2)
    (E)
    (C "Рисунок 3.2 – Контейнерный уровень модели C4")
    (E)
    (B "Внутри границы находятся интернет-магазин и кабинет аналитика на React 19, встраиваемый JS-трекер, серверная часть на Node.js 24 и Express 5, сервис помощника, интеллектуальный микросервис на Node.js 22 и TensorFlow.js и база PostgreSQL 18. Трекер передает пакеты по HTTPS с ключом проекта, кабинет обращается к серверу с токеном JWT, сервер работает с базой по SQL и вызывает микросервис прогноза по HTTPS с ключом сервиса. Сервис помощника получает уже посчитанные агрегаты. Отдельный брокер сообщений не используется: очередь скоринга хранится в таблице базы данных.")
    (B "На рисунке 3.3 контейнер серверной части раскрыт до компонентов. В нем сосредоточена классическая бизнес-логика.")
    (E)
    (P $img3)
    (E)
    (C "Рисунок 3.3 – Компонентный уровень модели C4 (серверная часть)")
    (E)
    (B "Точка входа выполняет проверку токена или ключа проекта, ограничение частоты запросов и проверку схемы. Дальше запрос обрабатывает модуль авторизации, модуль проектов и магазина, сборщик телеметрии или сервис тепловых карт. Сборщик записывает пакет и ставит задание в очередь. Фоновый обработчик считает признаки и индекс фрустрации и вызывает модель через ScoringClient. Размыкатель цепи не дает серии сбоев остановить прием телеметрии. Контроллер помощника отдает наружу только агрегаты и не передает сырые события. Размещение этих контейнеров по физическим узлам показано на рисунке 3.4.")
  )
  Insert-BlockBefore $doc "На рисунке 3.4 представлено размещение компонентов" $c4

  Insert-BlockBefore $doc "Итоговый стек обеспечивает выполнение требований задания" @(
    (B "Из вспомогательных средств отдельный брокер сообщений не применяется: очередь заданий на скоринг — это таблица scoring_jobs с блокировкой SKIP LOCKED. Для учебного развертывания база данных поднимается контейнером Docker Compose. Журналы компонентов пишутся в стандартный поток вывода и не содержат паролей, ключей и значений полей ввода.")
  )

  Insert-BlockBefore $doc "Схема приведена к третьей нормальной форме" @(
    (B "Типы данных выбраны по характеру атрибутов и указаны в таблице 3.4. Идентификатор сессии имеет тип uuid и создается трекером, остальные первичные ключи — целые. Денежные величины хранятся как numeric с двумя знаками, счетчики — как целые, доли и индекс — как числа с плавающей точкой в диапазоне от 0 до 1, момент времени — как отметка времени, статусы — как текст с ограничением CHECK, пакет событий — как jsonb. Дополнительно схема содержит внешние ключи с каскадным удалением, уникальные ограничения, индексы, в том числе GIN по полю payload и частичный индекс очереди, и пронумерованные SQL-миграции, которыми она создается при развертывании.")
  )

  $code = @(
    (B "Интеграционный сервис и обработка ошибок сосредоточены в классе ScoringClient и размыкателе цепи. Клиент — единственное место серверной части, которому известен контракт микросервиса. Ответ с кодом 400 или 401 не повторяется. Сетевой сбой, код 5xx и таймаут 2 с считаются временными: после пяти таких ответов подряд размыкатель на 30 с перестает вызывать микросервис, а сессия сохраняется с индексом фрустрации и статусом резервного расчета. Успешный вызов показан на рисунке 3.5, отказ микросервиса — на рисунке 3.17.")
    (B "Фрагмент клиента интеграционного сервиса:")
    (K "async predict(features, modelVersion = 'active') {")
    (K "  const ctrl = new AbortController();")
    (K "  const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);")
    (K "  try {")
    (K "    const res = await fetch(this.mlUrl + '/v1/predict', {")
    (K "      method: 'POST',")
    (K "      headers: {")
    (K "        'content-type': 'application/json',")
    (K "        'x-service-key': this.serviceKey,")
    (K "      },")
    (K "      body: JSON.stringify({ model_version: modelVersion, features }),")
    (K "      signal: ctrl.signal,")
    (K "    });")
    (K "    if (res.status === 400 || res.status === 401) {")
    (K "      throw Object.assign(new Error('rejected'), { retryable: false });")
    (K "    }")
    (K "    if (!res.ok) {")
    (K "      throw Object.assign(new Error('ml_http'), { retryable: true });")
    (K "    }")
    (K "    return await res.json();")
    (K "  } catch (err) {")
    (K "    if (err.name === 'AbortError') {")
    (K "      throw Object.assign(new Error('timeout'), { retryable: true });")
    (K "    }")
    (K "    if (err.retryable === undefined) err.retryable = true;")
    (K "    throw err;")
    (K "  } finally {")
    (K "    clearTimeout(timer);")
    (K "  }")
    (K "}")
    (E)
    (B "Фрагмент размыкателя цепи:")
    (K "export function createBreaker({ threshold = 5, cooldownMs = 30000, now = Date.now } = {}) {")
    (K "  let failures = 0;")
    (K "  let openedAt = null;")
    (K "  return {")
    (K "    get state() {")
    (K "      if (openedAt === null) return 'closed';")
    (K "      if (now() - openedAt >= cooldownMs) return 'half-open';")
    (K "      return 'open';")
    (K "    },")
    (K "    allow() { return this.state !== 'open'; },")
    (K "    success() { failures = 0; openedAt = null; },")
    (K "    failure() {")
    (K "      failures += 1;")
    (K "      if (failures >= threshold) openedAt = now();")
    (K "    },")
    (K "  };")
    (K "}")
    (E)
  )
  Insert-BlockBefore $doc "Спроектированный интеллектуальный компонент решает задачу прогнозирования" $code

  Insert-BlockAfter $doc "сокращает объем разработки." @(
    (B "Ниже приведен фрагмент компонента StatusBadge. Статус сессии или заказа передается и текстовой подписью, и цветовым маркером, поэтому смысл не держится на одном цвете.")
    (K "export function StatusBadge({ status, label }) {")
    (K "  const cls =")
    (K "    status === 'ok' ? 'badge-ok' :")
    (K "    status === 'warn' ? 'badge-warn' :")
    (K "    status === 'danger' ? 'badge-danger' :")
    (K "    status === 'info' ? 'badge-info' : 'badge-muted';")
    (K "  return <span className={'badge ' + cls}>{label}</span>;")
    (K "}")
    (E)
  )

  $json = @(
    (B "Запрос на прогноз и успешный ответ имеют следующий вид. В теле передаются только числовые признаки из таблицы 3.5, без значений полей ввода и без сырых координат.")
    (K "POST /v1/predict")
    (K "x-service-key: <ключ сервиса>")
    (K "{")
    (K '  "model_version": "active",')
    (K '  "features": {')
    (K '    "clicks_per_min": 12.5,')
    (K '    "rage_clicks": 3,')
    (K '    "dead_clicks": 2,')
    (K '    "idle_ratio": 0.18,')
    (K '    "scroll_depth": 0.74,')
    (K '    "mouse_path_per_s": 420,')
    (K '    "field_revisits": 1,')
    (K '    "funnel_step": 3')
    (K "  }")
    (K "}")
    (E)
    (K "{")
    (K '  "p_abandon": 0.81,')
    (K '  "model_version": "1.0.0",')
    (K '  "importances": { "dead_clicks": 0.34, "idle_ratio": 0.22 }')
    (K "}")
    (E)
  )
  Insert-BlockBefore $doc "Классы ошибок разделены" $json

  Insert-BlockBefore $doc "Защита хранимых данных дополняется шифрованием тома" @(
    (B "Отдельно защищается интеллектуальная составляющая, потому что через нее нельзя ни вынести данные покупателя, ни подменить результат. На вход ML-сервиса допускаются только восемь числовых признаков: доли бездействия и глубины прокрутки должны лежать от 0 до 1, номер шага воронки — быть целым от 1 до 4, иначе сервис возвращает код 400 и вызов не повторяется. Смена активной версии модели и запуск обучения принимаются только с внутреннего адреса и только с ключом сервиса. Помощник, если языковая модель настроена, получает агрегаты проекта, а не пакеты телеметрии. Когда модель не настроена или недоступна, ответ строится локально по тем же агрегатам. Тела запросов к модели в журнал не пишутся.")
  )

  $doc.Save()
  Write-Host "SAVED shapes=$($doc.InlineShapes.Count)"
} finally {
  if ($doc) { $doc.Close($false) }
  if ($word.Documents.Count -eq 0) { $word.Quit() }
}
