import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);

function textOf(s) {
  return [...s.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");
}
function rowsOf(tableXml) {
  return [...tableXml.matchAll(/<w:tr[\s>][\s\S]*?<\/w:tr>/g)].map((m) => m[0]);
}
function cellsOf(row) {
  return [...row.matchAll(/<w:tc[\s>][\s\S]*?<\/w:tc>/g)].map((m) => m[0]);
}
function parasOf(cell) {
  return [...cell.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map((m) => textOf(m[0]));
}

function dump(a, b, file) {
  const s = xml.indexOf(a);
  const e = xml.indexOf(b, s + a.length);
  const chunk = xml.slice(s, e);
  const tables = [...chunk.matchAll(/<w:tbl[\s>][\s\S]*?<\/w:tbl>/g)].map((m) => m[0]);
  const lines = [];
  tables.forEach((t, ti) => {
    lines.push(`\n## table ${ti}`);
    rowsOf(t).forEach((row, ri) => {
      const cells = cellsOf(row);
      cells.forEach((c, ci) => {
        const ps = parasOf(c).filter((p) => p.trim());
        if (ps.length > 1) lines.push(`t${ti} r${ri} c${ci} MULTI(${ps.length})`);
        ps.forEach((p) => lines.push(`t${ti} r${ri} c${ci}: ${p}`));
      });
    });
  });
  fs.writeFileSync(file, lines.join("\n"), "utf8");
  console.log(file, lines.length, "tables", tables.length);
}

dump("Таблица 2.5 –", "2.4 Анализ требований", "_docx_work/uc-cells.txt");
dump("Таблица 2.6 –", "Таблица 2.7", "_docx_work/fr-cells.txt");
dump("Таблица 2.1 –", "Таблица 2.2", "_docx_work/comp-cells.txt");
dump("Таблица 2.4 –", "Таблица 2.5", "_docx_work/actor-cells.txt");
dump("Таблица 2.8 –", "2.4.6", "_docx_work/dict-cells.txt");
