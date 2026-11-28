import fs from "node:fs";
const xml = fs.readFileSync("_docx_work/extract/note-now/word/document.xml", "utf8");
const idxs = [];
let from = 0;
while (true) {
  const i = xml.indexOf("2 ИССЛЕДОВАНИЕ", from);
  if (i < 0) break;
  idxs.push(i);
  from = i + 10;
}
console.log("heads", idxs);
const s = idxs[idxs.length - 1];
const e = xml.indexOf("3 ПРОЕКТИРОВАНИЕ", s + 20);
const chunk = xml.slice(s, e).replace(/<[^>]+>/g, "");
for (const n of ["CatBoost", "Prisma", "Менеджер продукта", "видеозапис", "Системный мониторинг", "Экспортировать", "UX-аналитик", "Рисунок 2.3", "Рисунок 2.4", "Рисунок 2.5", "Рисунок 2.6", "UC-15", "UC-9", "нейросет"]) {
  console.log(n, chunk.split(n).length - 1);
}
console.log("bytes", chunk.length, "start", s, "end", e);
