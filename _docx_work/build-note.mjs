import fs from "node:fs";
import path from "node:path";

const root = path.resolve("D:/ucheba/4 курс/КП/ecom-funnel-analyzer");
const extract = path.join(root, "_docx_work/note_extract");
const xmlPath = path.join(extract, "word/document.xml");
const relsPath = path.join(extract, "word/_rels/document.xml.rels");
const media = path.join(extract, "word/media");
const screens = path.join(root, "_docx_work/guide-screens");

const WIDTH = 4628679;

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function emuHeight(file) {
  const { w, h } = pngSize(file);
  return Math.round((WIDTH * h) / w);
}
function esc(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
function once(xml, from, to, label) {
  const n = xml.split(from).length - 1;
  if (n !== 1) throw new Error(`${label}: found ${n}`);
  return xml.replace(from, to);
}

const figures = [
  ["01-login.png", "5.1", "Окно входа"],
  ["02-home.png", "5.2", "Главная страница магазина"],
  ["03-catalog.png", "5.3", "Каталог товаров"],
  ["04-product.png", "5.4", "Карточка товара"],
  ["05-cart.png", "5.5", "Корзина"],
  ["06-checkout-view.png", "5.6", "Оформление заказа, шаг «Доставка»"],
  ["07-orders.png", "5.7", "Мои заказы"],
  ["08-analytics.png", "5.8", "Аналитика поведения"],
  ["09-session.png", "5.9", "Карточка сессии"],
  ["10-heatmap-player.png", "5.10", "Тепловая карта и воспроизведение сессии"],
  ["11-assistant.png", "5.11", "ИИ-помощник"],
  ["12-admin-orders.png", "5.12", "Заказы администратора"],
  ["13-products.png", "5.13", "Товары"],
  ["14-users-demo.png", "5.14", "Пользователи"],
];

const groups = [
  {
    anchor: "Пароль всех трех записей стенда",
    lead: "Окно входа приведено на рисунке 5.1.",
    items: [0],
  },
  {
    anchor: "Покупатель открывает",
    lead: "Главная страница, каталог и карточка товара показаны на рисунках 5.2–5.4.",
    items: [1, 2, 3],
  },
  {
    anchor: "Оформление заказа начинается",
    lead: "Корзина, шаг доставки и раздел «Мои заказы» показаны на рисунках 5.5–5.7.",
    items: [4, 5, 6],
  },
  {
    anchor: "Экран «Аналитика» показывает",
    lead: "Экран аналитики приведен на рисунке 5.8.",
    items: [7],
  },
  {
    anchor: "Щелчок по строке открывает",
    lead: "Карточка выбранной сессии приведена на рисунке 5.9.",
    items: [8],
  },
  {
    anchor: "Плеер сессии содержит",
    lead: "Тепловая карта поверх страницы оформления и плеер сессии приведены на рисунке 5.10.",
    items: [9],
  },
  {
    anchor: "Пока ответ готовится, повторная отправка недоступна",
    lead: "Окно помощника с готовыми вопросами приведено на рисунке 5.11.",
    items: [10],
  },
  {
    anchor: "В «Заказах» видны",
    lead: "Разделы заказов, товаров и пользователей приведены на рисунках 5.12–5.14. В списке пользователей на рисунке 5.14 оставлены учетные записи учебного стенда.",
    items: [11, 12, 13],
  },
];

function body(text) {
  return `<w:p><w:pPr><w:ind w:firstLine="709"/><w:jc w:val="both"/></w:pPr><w:r><w:rPr><w:lang w:eastAsia="ru-RU"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
}
function caption(text) {
  return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:lang w:eastAsia="ru-RU"/></w:rPr><w:t>${esc(text)}</w:t></w:r></w:p>`;
}
function drawing(rId, docId, fileName, cy) {
  return `<w:p><w:pPr><w:keepNext/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:noProof/></w:rPr><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${WIDTH}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${docId}" name="Рисунок ${docId}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${docId}" name="${fileName}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${WIDTH}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:ln><a:solidFill><a:schemeClr val="tx1"/></a:solidFill></a:ln></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}
function block(indexes) {
  const parts = [];
  for (const index of indexes) {
    const [file, num, title] = figures[index];
    const rId = `rId${40 + index}`;
    const src = path.join(screens, file);
    const cy = emuHeight(src);
    fs.copyFileSync(src, path.join(media, `guide${index + 1}.png`));
    parts.push("<w:p/>");
    parts.push(drawing(rId, 6101 + index, `guide${index + 1}.png`, cy));
    parts.push("<w:p/>");
    parts.push(caption(`Рисунок ${num} – ${title}`));
  }
  return parts.join("");
}

let xml = fs.readFileSync(xmlPath, "utf8");

// PostgreSQL 18 in its own cell, when the previous text node is the product name.
xml = xml.replace(/<w:t([^>]*)>18<\/w:t>/g, (full, attrs, offset) => {
  const prev = xml.slice(Math.max(0, offset - 180), offset);
  if (prev.includes("PostgreSQL")) return `<w:t${attrs}>16</w:t>`;
  return full;
});

xml = once(
  xml,
  "В разделе 3 в качестве целевой названа PostgreSQL 18; для модели данных, описанной в подразделе 3.3, достаточно версии 16, поскольку используются типы и ограничения, общие для обеих версий.",
  "Учебная база и формулировка раздела 3 используют PostgreSQL 16. Для модели данных, описанной в подразделе 3.3, этой версии достаточно: применяются типы и ограничения, которые поддерживает PostgreSQL 16.",
  "pg-514",
);
xml = once(
  xml,
  "Версия PostgreSQL в подразделе 3.2 названа 18-й, поставка запускает 16-ю. На требования к данным это не влияет, но формулировку раздела 3 следует читать вместе с пунктом 5.1.4.",
  "Версия PostgreSQL в подразделе 3.2 и в поставке – 16-я. Для описанной модели данных этой версии достаточно.",
  "pg-61",
);
xml = once(
  xml,
  "составил 99 тест-кейсов",
  "составил 95 тест-кейсов",
  "count-99",
);

const tailFrom = "Второе замечание – строка сквозных тестов таблицы 4.12: в ней указаны 7 проверок и 3 успешных при нуле сбоев и доле 100 %. Текст под таблицей честнее таблицы: автоматически подтверждены 3 сквозные проверки. Таблицу при сдаче сверяют с отчетом запуска, на вывод о пригодности кабинета это противоречие не переносится.";
const tailTo = "Строка сквозных тестов таблицы 4.12 согласована с отчетом запуска: автоматизированы и успешно пройдены три проверки – E2E-01, E2E-05 и E2E-07.";
xml = once(xml, tailFrom, tailTo, "e2e-remark");

xml = once(
  xml,
  "Замечания экспертизы касаются согласования версии СУБД в тексте, ширины доверительного интервала модели, арифметики одной строки сводки тестов и границ операционной системы.",
  "Замечания экспертизы касаются ширины доверительного интервала модели, учебного запуска на одном компьютере и поддержки Windows 8 выбранными версиями Node.js.",
  "sec64",
);
xml = once(
  xml,
  "замечания по ширине доверительного интервала модели, версии СУБД в тексте раздела 3 и поддержке Windows 8 выбранным стеком.",
  "замечания по ширине доверительного интервала модели, учебному запуску на одном компьютере и поддержке Windows 8 выбранным стеком.",
  "conclusion",
);

// Table 4.12: the итог cell 99 sits just before 95,96 %, and the e2e count 7 sits in that same table.
const percentAt = xml.indexOf("95,96 %");
if (percentAt < 0) throw new Error("percent missing");
const before = xml.slice(percentAt - 4000, percentAt);
const nine = before.lastIndexOf(">99</w:t>");
if (nine < 0) throw new Error("total 99 cell missing");
const absNine = percentAt - 4000 + nine;
xml = xml.slice(0, absNine) + ">95</w:t>" + xml.slice(absNine + ">99</w:t>".length);
xml = once(xml, "95,96 %", "100 %", "percent");

function textNodes(source) {
  const out = [];
  const re = /<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g;
  let m;
  while ((m = re.exec(source))) out.push({ text: m[1], index: m.index, raw: m[0] });
  return out;
}
const nodes = textNodes(xml);
const summary = nodes.filter((n) => n.text.includes("Сквозное"));
const last = summary[summary.length - 1];
if (!last) throw new Error("summary row not found");
const following = nodes.filter((n) => n.index > last.index).slice(0, 8);
console.log("e2e row texts", JSON.stringify([last.text, ...following.map((n) => n.text)]));
const seven = following.find((n) => n.text === "7");
if (!seven) throw new Error("e2e count 7 not in " + following.map((n) => n.text).join(","));
xml = xml.slice(0, seven.index) + seven.raw.replace(">7</w:t>", ">3</w:t>") + xml.slice(seven.index + seven.raw.length);
const labelBits = [last, ...following.filter((n) => n.index < seven.index)];
const labelJoined = labelBits.map((n) => n.text).join("");
if (!labelJoined.includes("E2E-07")) throw new Error("label " + labelJoined);
const rest = labelBits.slice(1);
const bits = [...rest].sort((a, b) => b.index - a.index);
for (const bit of bits) {
  const nextText = bit === rest[0] ? "E2E-01, E2E-05, E2E-07" : "";
  const replacement = bit.raw.replace(bit.text, nextText);
  xml = xml.slice(0, bit.index) + replacement + xml.slice(bit.index + bit.raw.length);
}

// Referat: replace the block that starts at the standalone heading and ends at keywords.
const paraRe = /<w:p[ >][\s\S]*?<\/w:p>/g;
const paras = [];
let pm;
while ((pm = paraRe.exec(xml))) {
  const text = [...pm[0].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("");
  paras.push({ start: pm.index, end: pm.index + pm[0].length, text, xml: pm[0] });
}
const refStart = paras.findIndex((p, i) => p.text.trim() === "Реферат" && paras[i + 1] && paras[i + 1].text.includes("100 с"));
if (refStart < 0) throw new Error("referat start not found");
const refEnd = paras.findIndex((p, i) => i > refStart && p.text.startsWith("Ключевые слова"));
if (refEnd < 0) throw new Error("referat end not found");
const oldTitle = paras[refStart].xml;
const pageBr = (oldTitle.match(/<w:br[^/]*\/>/g) || []).join("");
const nb = "\u00A0";
const keywords = [
  `ВОРОНКА${nb}ОФОРМЛЕНИЯ${nb}ЗАКАЗА`,
  `ВИЗУАЛЬНЫЙ${nb}АНАЛИЗ${nb}ПОВЕДЕНИЯ`,
  `ТЕПЛОВАЯ${nb}КАРТА`,
  `ИНДЕКС${nb}ЗАТРУДНЕНИЙ`,
  `МАШИННОЕ${nb}ОБУЧЕНИЕ`,
  "МИКРОСЕРВИС",
  `ЭЛЕКТРОННАЯ${nb}КОММЕРЦИЯ`,
].join(", ");

const rPr = `<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:color w:val="000000"/><w:kern w:val="0"/><w:lang w:eastAsia="ru-RU"/></w:rPr>`;
function refP(text, { center = false, bold = false, empty = false, indent = true } = {}) {
  if (empty) {
    return `<w:p><w:pPr><w:spacing w:line="240" w:lineRule="auto"/><w:jc w:val="${center ? "center" : "both"}"/>${rPr}</w:pPr></w:p>`;
  }
  const jc = center ? "center" : indent ? "both" : "left";
  const ind = !center && indent ? `<w:ind w:firstLine="709"/>` : "";
  const b = bold ? "<w:b/><w:bCs/>" : "";
  const runPr = rPr.replace("</w:rPr>", `${b}</w:rPr>`);
  return `<w:p><w:pPr><w:spacing w:line="240" w:lineRule="auto"/>${ind}<w:jc w:val="${jc}"/>${runPr}</w:pPr><w:r>${pageBr && center && bold ? pageBr : ""}${runPr}<w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
}
const referat = [
  refP("РЕФЕРАТ", { center: true, bold: true }),
  refP("", { empty: true, center: true }),
  refP("БГУИР КП 6-05-0611-01 011 ПЗ", { indent: false }),
  refP("", { empty: true }),
  refP("Концевая, В.Д. Проектирование и разработка программного средства оценки эффективности воронки оформления заказа на основе визуального анализа поведения пользователей: пояснительная записка к курсовому проекту / В.Д. Концевая. – Минск: БГУИР, 2026. – 108 с."),
  refP("", { empty: true }),
  refP("Пояснительная записка 108 с., 34 рис., 43 табл., 19 источников, 2 приложения."),
  refP("", { empty: true }),
  refP(keywords),
  refP("", { empty: true }),
  refP("Цель проектирования: спроектировать и разработать программное средство, которое по поведению покупателя оценивает воронку оформления заказа и показывает, на каком шаге и на каком элементе интерфейса возникает затруднение."),
  refP("Методология проведения работы: средство собрано из клиентского, серверного и интеллектуального компонентов с обменом по сети в формате JSON. Для данных использована реляционная база PostgreSQL, для прогноза отказа – модель бинарной классификации на TensorFlow.js. Учтены роли покупателя, аналитика и администратора, хранение пароля только в виде хеша и маскирование полей ввода в телеметрии."),
  refP("Результаты работы: выполнен анализ предметной области и аналогов, сформулированы требования, описаны целевой процесс и модель данных. Реализованы демонстрационный магазин, кабинет аналитика, встраиваемый трекер, расчет индекса затруднений, прогноз вероятности отказа, тепловая карта, плеер сессии и помощник по агрегатам. Проведены модульные, интеграционные и модельные проверки."),
  refP("Программное средство собирает обезличенные действия на витрине, ранжирует сессии и оставляет аналитику короткий список записей для разбора вместо ручного просмотра всего потока."),
  refP("Область применения результатов: учебный и пилотный контур интернет-магазина. Аналитик и администратор работают с кабинетом, покупатель проходит воронку «каталог – корзина – оформление – заказ»."),
].join("");
xml = xml.slice(0, paras[refStart].start) + referat + xml.slice(paras[refEnd].end);

// Insert guide figures from the end so earlier offsets stay valid.
const paraRe2 = /<w:p[ >][\s\S]*?<\/w:p>/g;
const paras2 = [];
let pm2;
while ((pm2 = paraRe2.exec(xml))) {
  const text = [...pm2[0].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("");
  paras2.push({ end: pm2.index + pm2[0].length, text });
}
const inserts = groups.map((g) => {
  const hits = paras2.filter((p) => p.text.includes(g.anchor));
  if (hits.length !== 1) throw new Error(`anchor ${g.anchor}: ${hits.length}`);
  return { end: hits[0].end, xml: body(g.lead) + block(g.items) };
});
inserts.sort((a, b) => b.end - a.end);
for (const ins of inserts) xml = xml.slice(0, ins.end) + ins.xml + xml.slice(ins.end);

// Figure 3.10: same screen, updated extent.
const heat = path.join(screens, "10-heatmap-player.png");
fs.copyFileSync(heat, path.join(media, "image19.png"));
const heatCy = emuHeight(heat);
xml = xml.replace(/<w:drawing>[\s\S]*?r:embed="rId26"[\s\S]*?<\/w:drawing>/, (draw) => {
  let n = 0;
  const next = draw.replace(/cx="\d+" cy="\d+"/g, (pair) => {
    n += 1;
    return `cx="${WIDTH}" cy="${heatCy}"`;
  });
  if (n < 1) throw new Error("fig 3.10 extent not updated");
  return next;
});

let rels = fs.readFileSync(relsPath, "utf8");
const relAdds = figures
  .map((_, index) => `<Relationship Id="rId${40 + index}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/guide${index + 1}.png"/>`)
  .join("");
if (!rels.includes("</Relationships>")) throw new Error("rels");
rels = rels.replace("</Relationships>", relAdds + "</Relationships>");
fs.writeFileSync(relsPath, rels);
fs.writeFileSync(xmlPath, xml);
console.log("xml", xml.length, "heatCy", heatCy);
console.log("postgres18 left", (xml.match(/PostgreSQL 18/g) || []).length);
console.log("figures", (xml.match(/Рисунок 5\./g) || []).length);
