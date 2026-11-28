import fs from "node:fs";

const xml = fs.readFileSync("_docx_work/extract/live-now/document.xml", "utf8");
const rels = fs.readFileSync("_docx_work/extract/live-now/document.xml.rels", "utf8");
const relMap = {};
for (const m of rels.matchAll(/Id="([^"]+)"[^>]*Target="([^"]+)"/g)) relMap[m[1]] = m[2];

function around(needle) {
  const i = xml.indexOf(needle);
  if (i < 0) return console.log("MISS", needle);
  const slice = xml.slice(Math.max(0, i - 8000), i);
  const blips = [...slice.matchAll(/r:embed="([^"]+)"/g)];
  const last = blips.at(-1);
  const extents = [...slice.matchAll(/cx="(\d+)" cy="(\d+)"/g)];
  const ext = extents.at(-1);
  console.log(needle, "embed", last?.[1], "target", last ? relMap[last[1]] : "", "cx", ext?.[1], "cy", ext?.[2]);
}

around("диаграмма существующего");
around("диаграмма целевого");
around("Диаграмма вариантов использования");
around("Архитектура пайплайна");
around("Контекстная диаграмма программного");
around("Логическая модель данных");
