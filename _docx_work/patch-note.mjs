import fs from "fs";
import path from "path";

const root = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work";
const noteDir = path.join(root, "extract/note");
const xmlPath = path.join(noteDir, "word/document.xml");
const relsPath = path.join(noteDir, "word/_rels/document.xml.rels");
const media = path.join(noteDir, "word/media");

const images = [
  { file: "c4-context.png", name: "image38.png", rId: "rId47", docId: 980 },
  { file: "c4-container.png", name: "image39.png", rId: "rId48", docId: 981 },
  { file: "c4-component.png", name: "image40.png", rId: "rId49", docId: 982 },
];

for (const img of images) {
  const src = path.join(root, "c4", img.file);
  const buf = fs.readFileSync(src);
  const png = buf;
  // read size from IHDR
  img.w = png.readUInt32BE(16);
  img.h = png.readUInt32BE(20);
  img.cx = 5868000;
  img.cy = Math.round((5868000 * img.h) / img.w);
  fs.copyFileSync(src, path.join(media, img.name));
  console.log(img.name, img.w, img.h, img.cx, img.cy);
}

let xml = fs.readFileSync(xmlPath, "utf8");

function transformText(text) {
  let t = text;
  t = t.replace(
    "Как следует из рисунка 3.6, при недоступности",
    "Как следует из рисунка 3.14, при недоступности"
  );
  t = t.replace(/(Рисунок|рисунке|рисунка|рисунку|рисунком) 3\.(\d+)/g, (m, word, num) => {
    const n = Number(num);
    if (n >= 1 && n <= 14) return `${word} 3.${n + 3}`;
    return m;
  });
  t = t.replace(
    "Рисунок 3.4 – Архитектура программного средства",
    "Рисунок 3.4 – Размещение компонентов по физическим узлам"
  );
  t = t.replace("3.1.3 Взаимодействие компонентов", "3.1.4 Взаимодействие компонентов");
  t = t.replace("3.1.2 Архитектурные паттерны", "3.1.3 Архитектурные паттерны");
  t = t.replace(
    "определяется архитектура и размещение компонентов",
    "определяется архитектура в нотации C4 и размещение компонентов"
  );
  return t;
}

let changed = 0;
xml = xml.replace(/<w:t([^>]*)>([\s\S]*?)<\/w:t>/g, (full, attrs, text) => {
  const next = transformText(text);
  if (next !== text) changed++;
  return `<w:t${attrs}>${next}</w:t>`;
});
console.log("text nodes changed", changed);

function esc(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
const RPR = "<w:rPr><w:lang w:eastAsia=\"ru-RU\"/></w:rPr>";
const body = (text, keepNext = false) =>
  `<w:p w:rsidR="00B749F9" w:rsidRDefault="00B749F9"><w:pPr>${keepNext ? "<w:keepNext/>" : ""}<w:ind w:firstLine="708"/><w:jc w:val="both"/>${RPR}</w:pPr><w:r>${RPR}<w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
const caption = (text) =>
  `<w:p w:rsidR="00B749F9" w:rsidRDefault="00B749F9"><w:pPr><w:jc w:val="center"/>${RPR}</w:pPr><w:r>${RPR}<w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
const empty = () =>
  `<w:p w:rsidR="00B749F9" w:rsidRDefault="00B749F9"><w:pPr>${RPR}</w:pPr></w:p>`;
const codeLine = (text) => {
  const rpr =
    '<w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US" w:eastAsia="ru-RU"/></w:rPr>';
  return `<w:p w:rsidR="00B749F9" w:rsidRDefault="00B749F9"><w:pPr><w:keepNext/><w:keepLines/></w:pPr><w:r>${rpr}<w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
};
const imagePara = (img) =>
  `<w:p w:rsidR="00B749F9" w:rsidRDefault="00B749F9"><w:pPr><w:keepNext/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:noProof/></w:rPr><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${img.cx}" cy="${img.cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${img.docId}" name="Рисунок ${img.docId}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${img.docId}" name="${img.name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${img.rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${img.cx}" cy="${img.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:ln><a:solidFill><a:schemeClr val="tx1"/></a:solidFill></a:ln></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;

function figure(intro, img, cap) {
  return [body(intro, true), empty(), imagePara(img), empty(), caption(cap), empty()].join("");
}
function codes(lines) {
  return lines.map(codeLine).join("") + empty();
}

const [ctxImg, contImg, compImg] = images;

const c4 = [
  body(
    "3.1.2 Архитектурные решения в нотации C4. Состав и связи программного средства описаны моделью C4. По методическим рекомендациям достаточно первых трех уровней: контекстного, контейнерного и компонентного. Четвертый, кодовый уровень для интеграционного контура приведен листингом в подразделе 3.4. Человек и программная система показаны темно-синим, внешняя система — серым, контейнер — синим, компонент — голубым, база данных — цилиндром, граница системы или контейнера — пунктиром."
  ),
  figure(
    "На рисунке 3.1 показан контекстный уровень: программное средство как одна система и те, кто с ней взаимодействует.",
    ctxImg,
    "Рисунок 3.1 – Контекстный уровень модели C4"
  ),
  body(
    "Покупатель пользуется демонстрационным магазином и тем самым порождает события поведения. Аналитик просматривает сессии, тепловые карты и результат прогноза. Администратор ведет учетные записи, товары и заказы. Единственная внешняя система — языковая модель провайдера. Ее вызывает только сервис помощника и только если заданы адрес и ключ. Без этой настройки помощник отвечает по агрегатам локально, а прогнозирование отказа от языковой модели не зависит."
  ),
  figure(
    "На рисунке 3.2 система раскрыта до контейнеров: отдельно запускаемых приложений и хранилища внутри границы программного средства.",
    contImg,
    "Рисунок 3.2 – Контейнерный уровень модели C4"
  ),
  body(
    "Внутри границы находятся интернет-магазин и кабинет аналитика на React 19, встраиваемый JS-трекер, серверная часть на Node.js 24 и Express 5, сервис помощника, интеллектуальный микросервис на Node.js 22 и TensorFlow.js и база PostgreSQL 18. Трекер передает пакеты по HTTPS с ключом проекта, кабинет обращается к серверу с токеном JWT, сервер работает с базой по SQL и вызывает микросервис прогноза по HTTPS с ключом сервиса. Сервис помощника получает уже посчитанные агрегаты. Отдельный брокер сообщений не используется: очередь скоринга хранится в таблице базы данных."
  ),
  figure(
    "На рисунке 3.3 контейнер серверной части раскрыт до компонентов. В нем сосредоточена классическая бизнес-логика.",
    compImg,
    "Рисунок 3.3 – Компонентный уровень модели C4 (серверная часть)"
  ),
  body(
    "Точка входа выполняет проверку токена или ключа проекта, ограничение частоты запросов и проверку схемы. Дальше запрос обрабатывает модуль авторизации, модуль проектов и магазина, сборщик телеметрии или сервис тепловых карт. Сборщик записывает пакет и ставит задание в очередь. Фоновый обработчик считает признаки и индекс фрустрации и вызывает модель через ScoringClient. Размыкатель цепи не дает серии сбоев остановить прием телеметрии. Контроллер помощника отдает наружу только агрегаты и не передает сырые события. Размещение этих контейнеров по физическим узлам показано на рисунке 3.4."
  ),
].join("");

const style = body(
  "Базовая инфраструктура построена в клиент-серверном стиле: представление отделено от прикладной логики и от данных. Прикладная логика собрана на серверном узле и принимает поток коротких запросов событийно. Интеллектуальная часть вынесена в отдельный микросервис, поэтому серверная часть не содержит кода инференса и обращается к модели только через адаптер. Отказ прогноза при этом не останавливает прием и хранение телеметрии."
);

const stack = body(
  "Из вспомогательных средств отдельный брокер сообщений не применяется: очередь заданий на скоринг — это таблица scoring_jobs с блокировкой SKIP LOCKED. Для учебного развертывания база данных поднимается контейнером Docker Compose. Журналы компонентов пишутся в стандартный поток вывода и не содержат паролей, ключей и значений полей ввода."
);

const types = body(
  "Типы данных выбраны по характеру атрибутов и указаны в таблице 3.4. Идентификатор сессии имеет тип uuid и создается трекером, остальные первичные ключи — целые. Денежные величины хранятся как numeric с двумя знаками, счетчики — как целые, доли и индекс — как числа с плавающей точкой в диапазоне от 0 до 1, момент времени — как отметка времени, статусы — как текст с ограничением CHECK, пакет событий — как jsonb. Дополнительно схема содержит внешние ключи с каскадным удалением, уникальные ограничения, индексы, в том числе GIN по полю payload и частичный индекс очереди, и пронумерованные SQL-миграции, которыми она создается при развертывании."
);

const listingIntro = body(
  "Интеграционный сервис и обработка ошибок сосредоточены в классе ScoringClient и размыкателе цепи. Клиент — единственное место серверной части, которому известен контракт микросервиса. Ответ с кодом 400 или 401 не повторяется. Сетевой сбой, код 5xx и таймаут 2 с считаются временными: после пяти таких ответов подряд размыкатель на 30 с перестает вызывать микросервис, а сессия сохраняется с индексом фрустрации и статусом резервного расчета. Успешный вызов показан на рисунке 3.5, отказ микросервиса — на рисунке 3.17."
);
const clientLines = [
  "async predict(features, modelVersion = 'active') {",
  "  const ctrl = new AbortController();",
  "  const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);",
  "  try {",
  "    const res = await fetch(this.mlUrl + '/v1/predict', {",
  "      method: 'POST',",
  "      headers: {",
  "        'content-type': 'application/json',",
  "        'x-service-key': this.serviceKey,",
  "      },",
  "      body: JSON.stringify({ model_version: modelVersion, features }),",
  "      signal: ctrl.signal,",
  "    });",
  "    if (res.status === 400 || res.status === 401) {",
  "      throw Object.assign(new Error('rejected'), { retryable: false });",
  "    }",
  "    if (!res.ok) {",
  "      throw Object.assign(new Error('ml_http'), { retryable: true });",
  "    }",
  "    return await res.json();",
  "  } catch (err) {",
  "    if (err.name === 'AbortError') {",
  "      throw Object.assign(new Error('timeout'), { retryable: true });",
  "    }",
  "    if (err.retryable === undefined) err.retryable = true;",
  "    throw err;",
  "  } finally {",
  "    clearTimeout(timer);",
  "  }",
  "}",
];
const breakerLines = [
  "export function createBreaker({ threshold = 5, cooldownMs = 30000, now = Date.now } = {}) {",
  "  let failures = 0;",
  "  let openedAt = null;",
  "  return {",
  "    allow() { return this.state !== 'open'; },",
  "    success() { failures = 0; openedAt = null; },",
  "    failure() {",
  "      failures += 1;",
  "      if (failures >= threshold) openedAt = now();",
  "    },",
  "  };",
  "}",
];

const uiIntro = body(
  "Ниже приведен фрагмент компонента StatusBadge. Статус сессии или заказа передается и текстовой подписью, и цветовым маркером, поэтому смысл не держится на одном цвете."
);
const uiLines = [
  "export function StatusBadge({ status, label }) {",
  "  const cls =",
  "    status === 'ok' ? 'badge-ok' :",
  "    status === 'warn' ? 'badge-warn' :",
  "    status === 'danger' ? 'badge-danger' :",
  "    status === 'info' ? 'badge-info' : 'badge-muted';",
  "  return <span className={'badge ' + cls}>{label}</span>;",
  "}",
];

const jsonIntro = body(
  "Запрос на прогноз и успешный ответ имеют следующий вид. В теле передаются только числовые признаки из таблицы 3.5, без значений полей ввода и без сырых координат."
);
const jsonLines = [
  "POST /v1/predict",
  "x-service-key: <ключ сервиса>",
  "{",
  "  \"model_version\": \"active\",",
  "  \"features\": {",
  "    \"clicks_per_min\": 12.5,",
  "    \"rage_clicks\": 3,",
  "    \"dead_clicks\": 2,",
  "    \"idle_ratio\": 0.18,",
  "    \"scroll_depth\": 0.74,",
  "    \"mouse_path_per_s\": 420,",
  "    \"field_revisits\": 1,",
  "    \"funnel_step\": 3",
  "  }",
  "}",
  "",
  "{",
  "  \"p_abandon\": 0.81,",
  "  \"model_version\": \"1.0.0\",",
  "  \"importances\": { \"dead_clicks\": 0.34, \"idle_ratio\": 0.22 }",
  "}",
];

const security = body(
  "Отдельно защищается интеллектуальная составляющая, потому что через нее нельзя ни вынести данные покупателя, ни подменить результат. На вход ML-сервиса допускаются только восемь числовых признаков: доли бездействия и глубины прокрутки должны лежать от 0 до 1, номер шага воронки — быть целым от 1 до 4, иначе сервис возвращает код 400 и вызов не повторяется. Смена активной версии модели и запуск обучения принимаются только с внутреннего адреса и только с ключом сервиса. Помощник, если языковая модель настроена, получает агрегаты проекта, а не пакеты телеметрии. Когда модель не настроена или недоступна, ответ строится локально по тем же агрегатам. Тела запросов к модели в журнал не пишутся."
);

function findPara(xml, needle, which) {
  const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
  const hits = [];
  let m;
  while ((m = re.exec(xml))) {
    const text = m[0].replace(/<[^>]+>/g, "");
    if (text.includes(needle)) hits.push({ start: m.index, end: m.index + m[0].length });
  }
  if (hits.length !== 1) throw new Error(`«${needle}» найдено ${hits.length} раз`);
  return which === "end" ? hits[0].end : hits[0].start;
}

const inserts = [
  { at: findPara(xml, "Распределение компонентов по узлам, технологии их реализации", "start"), xml: style },
  { at: findPara(xml, "На рисунке 3.4 представлено размещение компонентов", "start"), xml: c4 },
  { at: findPara(xml, "Итоговый стек обеспечивает выполнение требований задания", "start"), xml: stack },
  { at: findPara(xml, "Схема приведена к третьей нормальной форме", "start"), xml: types },
  {
    at: findPara(xml, "Спроектированный интеллектуальный компонент решает задачу прогнозирования", "start"),
    xml: listingIntro + body("Фрагмент клиента интеграционного сервиса:") + codes(clientLines) + body("Фрагмент размыкателя цепи:") + codes(breakerLines),
  },
  {
    at: findPara(xml, "сокращает объем разработки.", "end"),
    xml: uiIntro + codes(uiLines),
  },
  {
    at: findPara(xml, "Классы ошибок разделены", "start"),
    xml: jsonIntro + codes(jsonLines),
  },
  { at: findPara(xml, "Защита хранимых данных дополняется шифрованием тома", "start"), xml: security },
];

inserts.sort((a, b) => b.at - a.at);
for (const ins of inserts) {
  xml = xml.slice(0, ins.at) + ins.xml + xml.slice(ins.at);
}
console.log("insertions", inserts.length);

fs.writeFileSync(xmlPath, xml, "utf8");

let rels = fs.readFileSync(relsPath, "utf8");
if (rels.includes("rId47")) throw new Error("rId47 already used");
const relXml = images
  .map(
    (img) =>
      `<Relationship Id="${img.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${img.name}"/>`
  )
  .join("");
rels = rels.replace("</Relationships>", relXml + "</Relationships>");
fs.writeFileSync(relsPath, rels, "utf8");
console.log("rels updated");
