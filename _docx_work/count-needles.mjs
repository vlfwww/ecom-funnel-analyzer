import fs from "node:fs";

const xml = fs.readFileSync("_docx_work/note_extract/word/document.xml", "utf8");
const needles = [
  "PostgreSQL 18",
  "99 тест",
  "95,96",
  "E2E-01",
  "Версия PostgreSQL",
  "арифметики",
  "Ключевые слова",
  "Пояснительная записка содержит",
  "Пароль всех трех",
  "5.2.2 Покупатель",
  "Плеер сессии содержит",
  "5.2.4 Раздел",
  "5.2.5 Администратор",
  "rId26",
];
for (const n of needles) {
  let c = 0;
  let i = 0;
  while ((i = xml.indexOf(n, i)) !== -1) {
    c++;
    i += n.length;
  }
  console.log(c, n);
}
