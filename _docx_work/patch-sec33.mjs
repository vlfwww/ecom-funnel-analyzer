import fs from "fs";
import { execFileSync } from "child_process";

const docx = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/Пояснительная_записка.docx";
const xmlPath = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/document.xml";
const png = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/fig36.png";
let xml = fs.readFileSync(xmlPath, "utf8");

function decode(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"');
}
function encode(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
function textOf(p) {
  return decode([...p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(""));
}
function rebuild(p, text) {
  const open = p.match(/^<w:p\b[^>]*>/)[0];
  const pPr = (p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [""])[0];
  const rPrMatch = p.match(/<w:rPr>[\s\S]*?<\/w:rPr>/);
  const rPr = rPrMatch ? rPrMatch[0] : "";
  return `${open}${pPr}<w:r>${rPr}<w:t xml:space="preserve">${encode(text)}</w:t></w:r></w:p>`;
}

const exact = new Map();
function put(oldText, newText) {
  exact.set(oldText, newText);
}

put(
  "3.3.1 Физическая модель данных. Информационная база реализована в реляционной СУБД PostgreSQL. Логическая модель, представленная в подразделе 2.4, детализирована до физической схемы, включающей одиннадцать таблиц: users, projects, products, orders, order_items, sessions, telemetry_batches, session_features, scoring_results, scoring_jobs и heatmaps. Таблицы products, orders и order_items обеспечивают работу демонстрационного интернет-магазина, на примере которого анализируется воронка оформления заказа; остальные таблицы относятся к подсистеме аналитики.",
  "3.3.1 Физическая модель данных. Информационная база реализована в реляционной СУБД PostgreSQL 16. Логическая модель, представленная в подразделе 2.4, детализирована до физической схемы из двенадцати таблиц: users, projects, products, orders, order_items, order_status_history, sessions, telemetry_batches, session_features, scoring_results, scoring_jobs и heatmaps. Таблицы products, orders, order_items и order_status_history обеспечивают работу демонстрационного интернет-магазина, на примере которого анализируется воронка оформления заказа; остальные таблицы относятся к подсистеме аналитики."
);

const hits = [];
xml = xml.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) => {
  const t = textOf(p);
  if (exact.has(t)) {
    hits.push("exact: " + t.slice(0, 60));
    return rebuild(p, exact.get(t));
  }
  if (t.startsWith("Все связи, изображенные на рисунке 3.6")) {
    hits.push("cascade");
    return rebuild(
      p,
      "Связи на рисунке 3.6 проведены внешними ключами. Удаление проекта каскадно удаляет его товары, сессии и тепловые карты, удаление сессии каскадно удаляет пакеты телеметрии, признаки, результаты скоринга, задания очереди и заказы, удаление заказа каскадно удаляет позиции и историю статусов. Ссылка позиции заказа на товар задана как ON DELETE RESTRICT: товар, уже входящий в заказ, физически не удаляется, а помечается моментом archived_at. Необязательные ссылки sessions.user_id, orders.user_id и order_status_history.changed_by при удалении пользователя обнуляются (ON DELETE SET NULL), на рисунке 3.6 они показаны пунктиром. Связь один к одному с session_features обеспечена тем, что session_id является первичным ключом, а с scoring_jobs и scoring_results — уникальным ограничением на session_id."
    );
  }
  if (t.startsWith("Типы данных выбраны по характеру атрибутов")) {
    hits.push("types");
    return rebuild(
      p,
      "Типы данных выбраны по характеру атрибутов и указаны в таблице 3.4. Идентификатор сессии имеет тип uuid и создается трекером, остальные первичные ключи — целые. Денежные величины хранятся как numeric с двумя знаками, счетчики — как целые, доли и индекс — как числа с плавающей точкой в диапазоне от 0 до 1, момент времени — как отметка времени, статусы — как текст с ограничением CHECK, пакет событий — как jsonb. Дополнительно схема содержит внешние ключи с действиями CASCADE, RESTRICT и SET NULL, уникальные ограничения, индексы, в том числе GIN по полю payload и частичный индекс очереди scoring_jobs, и пронумерованные SQL-миграции 001–010, которыми она создается при развертывании."
    );
  }
  if (t.startsWith("Единственным намеренным отступлением")) {
    hits.push("jsonb");
    return rebuild(
      p,
      "Единственным намеренным отступлением от полной нормализации является атрибут payload типа JSONB в таблице telemetry_batches. Он хранит неструктурированный массив событий (клики, перемещения, прокрутка), состав которого меняется между версиями трекера. Для аналитики из него формируется нормализованная запись session_features, а для разбора отдельных событий создано представление events. Для таблицы применяется индекс GIN по payload. Месячное секционирование не используется: уникальность пары (session_id, seq) нельзя сохранить, если ключ секции не входит в уникальное ограничение. Срок хранения пакетов — 90 дней, после чего они удаляются, а агрегированные признаки сохраняются."
    );
  }
  const cells = {
    "id (PK); login (UNIQUE); password_hash (bcrypt); role CHECK IN (client, analyst, admin)":
      "id (PK); login (UNIQUE); email (UNIQUE, если задан); password_hash (bcrypt); role CHECK IN (client, analyst, admin); first_name; last_name; phone; address; avatar_url",
    "id (PK); user_id (FK); domain; api_key_hash (UNIQUE, SHA-256); status":
      "id (PK); user_id (FK, CASCADE); domain; api_key_hash (UNIQUE, SHA-256); status CHECK IN (active, paused, archived); created_at",
    "id (PK); project_id (FK); title; price NUMERIC(12,2) CHECK ≥ 0; stock CHECK ≥ 0":
      "id (PK); project_id (FK, CASCADE); title; price NUMERIC(12,2) CHECK ≥ 0; stock INTEGER CHECK ≥ 0; category; image_url; created_at; archived_at",
    "id (PK); session_id (FK); total NUMERIC(12,2); status; created_at":
      "id (PK); session_id (FK, CASCADE); user_id (FK, SET NULL); total NUMERIC(12,2) CHECK ≥ 0; status CHECK IN (new, confirmed, shipped, delivered, cancelled); customer_name; phone; address; created_at",
    "(order_id, product_id) (составной PK, FK); quantity CHECK > 0; unit_price":
      "(order_id, product_id) — составной PK; order_id FK CASCADE; product_id FK RESTRICT; quantity CHECK > 0; unit_price NUMERIC(12,2) CHECK ≥ 0",
    "id UUID (PK, формируется трекером); project_id (FK); user_agent; device_type; started_at; ended_at; outcome IN (active, ordered, abandoned)":
      "id UUID (PK, формируется трекером); project_id (FK, CASCADE); user_id (FK, SET NULL); user_agent; device_type; started_at; ended_at; outcome CHECK IN (active, ordered, abandoned); is_demo",
    "session_id (PK, FK); clicks; rage_clicks; dead_clicks; idle_ms; scroll_depth; mouse_path_px; funnel_step":
      "session_id (PK, FK); clicks; rage_clicks; dead_clicks; idle_ms; scroll_depth REAL CHECK 0..1; mouse_path_px REAL; field_revisits; funnel_step SMALLINT CHECK 1..4; updated_at",
    "id (PK); session_id (FK); friction_score CHECK 0..1; p_abandon (NULL допускается); model_version; status IN (scored, fallback, critical)":
      "id (PK); session_id (FK, UNIQUE); friction_score REAL CHECK 0..1; p_abandon REAL NULL CHECK 0..1; model_version; status CHECK IN (scored, fallback, critical); scored_at; importances JSONB",
    "id (PK); session_id (FK, UNIQUE); state; attempts; next_attempt_at":
      "id (PK); session_id (FK, UNIQUE); state CHECK IN (pending, processing, done, failed); attempts; next_attempt_at",
    "id (PK); project_id (FK); page_url; type; screenshot_path":
      "id (PK); project_id (FK, CASCADE); page_url; type CHECK IN (click, move, scroll); screenshot_path; created_at",
  };
  if (cells[t]) {
    hits.push("cell: " + t.slice(0, 40));
    return rebuild(p, cells[t]);
  }
  return p;
});

const row = `<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="2250" w:type="dxa"/></w:tcPr><w:p><w:r><w:rPr><w:i/><w:iCs/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t>order_status_history</w:t></w:r></w:p></w:tc><w:tc><w:tcPr><w:tcW w:w="2600" w:type="dxa"/></w:tcPr><w:p><w:r><w:rPr><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t>История смены статуса заказа</w:t></w:r></w:p></w:tc><w:tc><w:tcPr><w:tcW w:w="4505" w:type="dxa"/></w:tcPr><w:p><w:r><w:rPr><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t xml:space="preserve">${encode("id (PK); order_id (FK, CASCADE); status; changed_by (FK на users, SET NULL); changed_at")}</w:t></w:r></w:p></w:tc></w:tr>`;

const marker = "Позиции заказа";
const markerAt = xml.indexOf(marker);
if (markerAt < 0) throw new Error("order items row not found");
const trEnd = xml.indexOf("</w:tr>", markerAt);
if (trEnd < 0) throw new Error("tr end not found");
if (!xml.includes("order_status_history")) {
  xml = xml.slice(0, trEnd + 7) + row + xml.slice(trEnd + 7);
  hits.push("row inserted");
} else {
  hits.push("row already present");
}

const embed = xml.indexOf('r:embed="rId22"');
if (embed < 0) throw new Error("figure embed not found");
const from = Math.max(0, embed - 4000);
const to = embed + 200;
let chunk = xml.slice(from, to);
const pairs = [...chunk.matchAll(/cx="(\d+)" cy="(\d+)"/g)];
if (pairs.length < 1) throw new Error("no extents");
const widthEmu = 5832000;
const heightEmu = Math.round(widthEmu * (258 / 404));
for (const pair of pairs) {
  chunk = chunk.replace(pair[0], `cx="${widthEmu}" cy="${heightEmu}"`);
}
xml = xml.slice(0, from) + chunk + xml.slice(to);
hits.push("extents " + widthEmu + "x" + heightEmu + " n=" + pairs.length);

fs.writeFileSync(xmlPath, xml);
console.log(hits.join("\n"));

const backup = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/note-before-data-model.docx";
if (!fs.existsSync(backup)) fs.copyFileSync(docx, backup);

const ps = `
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$docx = '${docx}'
$xml = '${xmlPath}'
$png = '${png}'
$zip = [System.IO.Compression.ZipFile]::Open($docx, 'Update')
function Replace([string]$name, [string]$src) {
  $old = $zip.Entries | Where-Object { $_.FullName -eq $name }
  if (-not $old) { throw "missing $name" }
  $old.Delete()
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $src, $name) | Out-Null
}
Replace 'word/document.xml' $xml
Replace 'word/media/image15.png' $png
$zip.Dispose()
Write-Output 'docx updated'
`;
const ps1 = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/patch-sec33.ps1";
fs.writeFileSync(ps1, ps);
execFileSync("powershell", ["-NoProfile", "-File", ps1], { stdio: "inherit" });
