import fs from "node:fs";
const xml = fs.readFileSync("_docx_work/extract/note-now/word/document.xml", "utf8");
const i = xml.indexOf("Таблица 2.6");
const j = xml.indexOf("Таблица 2.7", i);
const chunk = xml.slice(i, j);
const tables = [...chunk.matchAll(/<w:tbl[\s>][\s\S]*?<\/w:tbl>/g)];
function text(s) {
  return [...s.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join("").replace(/\s+/g, " ");
}
console.log("tables", tables.length);
const t = tables[0][0];
const rows = [...t.matchAll(/<w:tr[\s>][\s\S]*?<\/w:tr>/g)];
console.log("rows", rows.length);
const r = rows[1][0];
const cells = [...r.matchAll(/<w:tc[\s>][\s\S]*?<\/w:tc>/g)];
console.log("cells", cells.length);
cells.forEach((c, k) => {
  const ps = [...c[0].matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)];
  console.log(" cell", k, "paras", ps.length, ps.map((p) => text(p[0]).slice(0, 80)));
});
