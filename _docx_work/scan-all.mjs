import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);
const paras = [...xml.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map((m) =>
  [...m[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join(""),
);
const bad = [
  "Сгенерировать",
  "URL-адреса",
  "Friction Score",
  "виртуальн",
  "Сформировать отчет",
  "Создать пользователя",
  "системных логов",
  "потребления памяти",
  "цветной слой",
  "Выбор типа карты",
  "формата экспорта",
];
for (const b of bad) {
  const hits = paras.filter((p) => p.includes(b));
  console.log(hits.length, b);
  hits.forEach((p) => console.log("  ", p.slice(0, 160)));
}
