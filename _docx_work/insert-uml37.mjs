import fs from "fs";

const root = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer";
const base = `${root}/_docx_work/extract/note-now2/unzipped`;
const figs = `${root}/_docx_work/sec3-figs`;

const docPath = `${base}/word/document.xml`;
const relPath = `${base}/word/_rels/document.xml.rels`;
let xml = fs.readFileSync(docPath, "utf8");
let rels = fs.readFileSync(relPath, "utf8");

const anchor = `<w:p w14:paraId="1FCE5B5D" w14:textId="77777777" w:rsidR="008A606C" w:rsidRDefault="00B749F9"><w:pPr><w:ind w:firstLine="708"/><w:jc w:val="both"/><w:rPr><w:lang w:eastAsia="ru-RU"/></w:rPr></w:pPr><w:r><w:rPr><w:lang w:eastAsia="ru-RU"/></w:rPr><w:t>Описанные алгоритмы реализуют`;
const hits = xml.split(anchor).length - 1;
if (hits !== 1) throw new Error(`anchor count ${hits}`);

function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

let n = 1;
function pid() {
  return `A370${String(n++).padStart(4, "0")}`;
}

function body(text, { keep = false, parts = null } = {}) {
  const runs = (parts || [{ t: text }])
    .map((p) => {
      const i = p.i ? "<w:i/><w:iCs/>" : "";
      return `<w:r><w:rPr>${i}<w:lang w:eastAsia="ru-RU"/></w:rPr><w:t xml:space="preserve">${esc(p.t)}</w:t></w:r>`;
    })
    .join("");
  const keepXml = keep ? "<w:keepNext/>" : "";
  return `<w:p w14:paraId="${pid()}" w14:textId="77777777" w:rsidR="00A37001" w:rsidRDefault="00A37001"><w:pPr>${keepXml}<w:ind w:firstLine="708"/><w:jc w:val="both"/><w:rPr><w:lang w:eastAsia="ru-RU"/></w:rPr></w:pPr>${runs}</w:p>`;
}

function spacer(keep) {
  const keepXml = keep ? "<w:keepNext/>" : "";
  const proof = keep ? "<w:rPr><w:noProof/></w:rPr>" : "";
  return `<w:p w14:paraId="${pid()}" w14:textId="77777777" w:rsidR="00A37001" w:rsidRDefault="00A37001"><w:pPr>${keepXml}<w:jc w:val="center"/>${proof}</w:pPr></w:p>`;
}

function caption(text) {
  return `<w:p w14:paraId="${pid()}" w14:textId="77777777" w:rsidR="00A37001" w:rsidRDefault="00A37001"><w:pPr><w:jc w:val="center"/><w:rPr><w:lang w:eastAsia="ru-RU"/></w:rPr></w:pPr><w:r><w:rPr><w:lang w:eastAsia="ru-RU"/></w:rPr><w:t>${esc(text)}</w:t></w:r></w:p>`;
}

function drawing(rId, docId, name, cx, cy) {
  return `<w:p w14:paraId="${pid()}" w14:textId="77777777" w:rsidR="00A37001" w:rsidRDefault="00A37001"><w:pPr><w:keepNext/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:noProof/></w:rPr><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${docId}" name="${name}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${docId}" name="${name}.png"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

function figure(rId, docId, file, cx, cy, cap) {
  return [
    spacer(true),
    drawing(rId, docId, file, cx, cy),
    spacer(false),
    caption(cap),
    spacer(false),
  ].join("");
}

const cx = 5800000;
const blocks = [
  body(
    "На рисунке 3.18 приведена UML-диаграмма деятельности алгоритма оформления заказа. Дорожки соответствуют покупателю, программному средству и базе данных.",
    { keep: true },
  ),
  figure(
    "rId50",
    6115,
    "Рисунок 3.18",
    cx,
    Math.round(cx * 1280 / 1480),
    "Рисунок 3.18 – Диаграмма деятельности оформления заказа",
  ),
  body(
    "Покупатель входит в учетную запись. Программное средство проверяет корректность данных, база данных подтверждает, что запись найдена, и после этого открывается витрина. Покупатель переходит к оформлению, проверяет состав корзины и нажимает кнопку «Оформить». Если товар есть на складе, заказ сохраняется в одной транзакции: списывается остаток, фиксируются цена позиций и исход сессии ordered. Если остатка недостаточно, транзакция откатывается, и покупатель получает сообщение о недостающей позиции.",
  ),
  body(
    "На рисунке 3.19 тот же алгоритм показан UML-диаграммой последовательности: видно, в каком порядке покупатель, витрина, сервер и база данных обмениваются сообщениями.",
    { keep: true },
  ),
  figure(
    "rId51",
    6116,
    "Рисунок 3.19",
    cx,
    Math.round(cx * 920 / 1680),
    "Рисунок 3.19 – Диаграмма последовательности оформления заказа",
  ),
  body(
    "Сервер открывает транзакцию и проверяет остаток. При достаточном количестве товар списывается, заказ записывается, транзакция фиксируется, и витрина показывает экран подтверждения. При нехватке транзакция откатывается, и покупатель видит недостающую позицию. Запись заказа создается только в первой ветви.",
  ),
  body(
    "На рисунке 3.20 приведена UML-диаграмма последовательности сбора телеметрии и обнаружения яростных кликов.",
    { keep: true },
  ),
  figure(
    "rId52",
    6117,
    "Рисунок 3.20",
    cx,
    Math.round(cx * 958 / 1680),
    "Рисунок 3.20 – Диаграмма последовательности сбора телеметрии",
  ),
  body(
    "Трекер на каждом клике проверяет скользящее окно 400 мс и радиус 50 пикселей. Если в окне не меньше трёх кликов, фиксируется яростный клик и окно очищается. События копятся в буфере и уходят пакетом по таймеру, по заполнению или при закрытии вкладки. Сервер сохраняет пакет, ставит задание в очередь scoring_jobs и сразу подтверждает прием. Если сеть недоступна, тот же пакет отправляется повторно с прежним номером seq. Скоринг после постановки задания показан на рисунке 3.5.",
  ),
];

xml = xml.replace(anchor, blocks.join("") + anchor);
if (!xml.includes("Рисунок 3.18") || !xml.includes("Рисунок 3.20") || xml.includes(anchor) === false) {
  throw new Error("insert failed");
}
const cap18 = xml.split("Рисунок 3.18 – Диаграмма деятельности").length - 1;
if (cap18 !== 1) throw new Error("caption 3.18 count " + cap18);

const relChunk = [
  `<Relationship Id="rId50" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image41.png"/>`,
  `<Relationship Id="rId51" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image42.png"/>`,
  `<Relationship Id="rId52" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image43.png"/>`,
].join("");
if (rels.includes("rId50")) throw new Error("rId50 exists");
rels = rels.replace("</Relationships>", relChunk + "</Relationships>");

fs.copyFileSync(`${figs}/uml-activity-order.png`, `${base}/word/media/image41.png`);
fs.copyFileSync(`${figs}/uml-seq-order.png`, `${base}/word/media/image42.png`);
fs.copyFileSync(`${figs}/uml-seq-telemetry.png`, `${base}/word/media/image43.png`);
fs.writeFileSync(docPath, xml);
fs.writeFileSync(relPath, rels);
console.log("patched", "cx", cx, "cy", [
  Math.round(cx * 1280 / 1480),
  Math.round(cx * 920 / 1680),
  Math.round(cx * 958 / 1680),
].join(","));
