import fs from "node:fs";

const xml = fs.readFileSync("_docx_work/extract/live-now/document.xml", "utf8");
const start = xml.indexOf("Таблица 2.5 – Описание вариантов использования");
const end = xml.indexOf("2.4 Анализ требований", start);
const chunk = xml.slice(start, end);
const tables = [...chunk.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>/g)];
console.log("tables", tables.length);

function text(s) {
  return [...s.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join("");
}

const lines = [];
tables.forEach((t, ti) => {
  const rows = [...t[0].matchAll(/<w:tr[\s>][\s\S]*?<\/w:tr>/g)];
  lines.push(`\nTABLE ${ti} rows ${rows.length}`);
  rows.forEach((r, ri) => {
    const cells = [...r[0].matchAll(/<w:tc[\s>][\s\S]*?<\/w:tc>/g)];
    const span = (r[0].match(/w:gridSpan w:val="(\d+)"/) || [])[1] || "";
    const bits = cells.map((c) => text(c[0]).replace(/\s+/g, " ").slice(0, 110));
    lines.push(`${ri} cells=${cells.length}${span ? " span" + span : ""} | ${bits.join(" || ")}`);
  });
});
fs.writeFileSync("_docx_work/uc-tables.txt", lines.join("\n"), "utf8");
console.log("wrote", lines.length);
