import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);
const start = xml.lastIndexOf("2 ИССЛЕДОВАНИЕ");
const end = xml.indexOf("3 ПРОЕКТИРОВАНИЕ", start);
const chunk = xml.slice(start, end);
const paras = [...chunk.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map((m) =>
  [...m[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join(""),
);
const bad = [
  "Сгенерировать",
  "URL",
  "Friction",
  "виртуальн",
  "DOM",
  "Excel",
  "PDF",
  "Создать пользователя",
  "системн",
  "памяти",
  "CatBoost",
  "Prisma",
  "Менеджер",
  "видео",
  "heatmap.js",
  "скриншот",
  "перемотк",
];
paras.forEach((p) => {
  if (!p.trim()) return;
  if (bad.some((b) => p.includes(b))) console.log("BAD:", p);
});
console.log("paras", paras.length);
