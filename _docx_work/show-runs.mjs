import fs from "fs";
const xml = fs.readFileSync("_docx_work/extract/live-note/word/document.xml", "utf8");
const needles = [
  "Логическая модель данных",
  "На рисунке 2.6 пользователь",
  "2.4.6",
  "Словарь задает имена",
  "Спецификация раздела 2",
];
for (const needle of needles) {
  const i = xml.indexOf(needle);
  console.log("\n==", needle, i);
  if (i < 0) continue;
  const pStart = xml.lastIndexOf("<w:p ", i);
  const pEnd = xml.indexOf("</w:p>", i) + 6;
  const p = xml.slice(pStart, pEnd);
  const runs = [...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]);
  console.log("runs", runs.length);
  runs.forEach((r, n) => console.log(n, JSON.stringify(r)));
}
