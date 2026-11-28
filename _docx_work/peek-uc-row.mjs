import fs from "node:fs";

const xml = fs.readFileSync("_docx_work/extract/note-now/word/document.xml", "utf8");
const start = xml.indexOf("Таблица 2.5 – Описание вариантов использования");
const end = xml.indexOf("</w:tbl>", start) + "</w:tbl>".length;
const table = xml.slice(start, end);
const rows = [...table.matchAll(/<w:tr[\s>][\s\S]*?<\/w:tr>/g)].map((m) => m[0]);
function brief(row) {
  const shd = (row.match(/<w:shd [^>]*>/g) || []).join(" | ");
  const pStyle = (row.match(/w:val="([^"]+)"/g) || []).slice(0, 6).join(" ");
  const text = [...row.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join("").slice(0, 60);
  return { text, shd, pStyle, len: row.length };
}
console.log(JSON.stringify(brief(rows[0]), null, 2));
console.log("---row1---");
console.log(JSON.stringify(brief(rows[1]), null, 2));
console.log("---row8---");
console.log(JSON.stringify(brief(rows[8]), null, 2));
fs.writeFileSync("_docx_work/uc-row0.xml", rows[0]);
fs.writeFileSync("_docx_work/uc-row1.xml", rows[1]);
