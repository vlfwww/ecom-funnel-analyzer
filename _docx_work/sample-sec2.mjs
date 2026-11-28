import fs from "fs";
const xml = fs.readFileSync(
  "_docx_work/extract/packed-check/word/document.xml",
  "utf8",
);
const start = xml.lastIndexOf("2 ИССЛЕДОВАНИЕ");
const end = xml.indexOf("3 ПРОЕКТИРОВАНИЕ", start);
const body = xml.slice(start, end).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
for (const w of ["TensorFlow", "нейрон", "сети", "отказ", "Friction", "индекс трения", "маска", "90", "покупател", "администратор", "аналитик"]) {
  console.log((body.split(w).length - 1), w);
}
const i = body.indexOf("2.2");
fs.writeFileSync("_docx_work/sec2-sample.txt", body.slice(i, i + 4500), "utf8");
const j = body.indexOf("UC-12");
fs.writeFileSync("_docx_work/sec2-uc.txt", body.slice(j - 200, j + 2500), "utf8");
console.log("sample written", body.length);
