import fs from "fs";

const xml = fs.readFileSync("_docx_work/extract/live-note/word/document.xml", "utf8");

function decode(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}
function textOf(p) {
  return decode([...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join(""));
}

const list = [];
const re = /<w:p [\s\S]*?<\/w:p>/g;
let m;
while ((m = re.exec(xml))) list.push({ i: m.index, xml: m[0], text: textOf(m[0]) });

const hits = list
  .map((p, n) => ({ n, ...p }))
  .filter((p) =>
    /Логическая модель|На рисунке 2\.6|2\.4\.5|2\.4\.6|Верификация|Спецификация раздела 2|Рисунок 2\.6/.test(p.text),
  );

const out = [];
for (const h of hits) {
  const pPr = (h.xml.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || ["(no pPr)"])[0];
  out.push(`\n# ${h.n} @${h.i}\nTEXT: ${h.text}\nPPR: ${pPr}\n`);
}
fs.writeFileSync("_docx_work/sec24-paras.txt", out.join("\n"), "utf8");
console.log("hits", hits.length);

const tblStart = xml.indexOf("Таблица 2.8 – Словарь данных");
const tbl = xml.indexOf("<w:tbl>", tblStart);
const tblEnd = xml.indexOf("</w:tbl>", tbl);
const table = xml.slice(tbl, tblEnd + 8);
const rows = [...table.matchAll(/<w:tr[\s\S]*?<\/w:tr>/g)].map((r) => r[0]);
console.log("dict rows", rows.length, "table len", table.length);
fs.writeFileSync("_docx_work/dict-row0.xml", rows[0], "utf8");
fs.writeFileSync("_docx_work/dict-row1.xml", rows[1], "utf8");
fs.writeFileSync("_docx_work/dict-row2.xml", rows[2], "utf8");
console.log("row0 text", textOf(rows[0]).slice(0, 300));
console.log("row1 text", textOf(rows[1]).slice(0, 400));
