import fs from "node:fs";
const xml = fs.readFileSync("_docx_work/note_extract/word/document.xml", "utf8");
const phrases = [
  "Покупатель открывает",
  "Оформление заказа начинается",
  "Экран «Аналитика» показывает",
  "Щелчок по строке открывает",
  "Плеер сессии содержит",
  "Раздел «ИИ-помощник»",
  "Администратор входит",
  "В «Заказах» видны",
  "назван",
  "18-й",
  "18-ю",
  ">18<",
  "PostgreSQL 18",
  "99 тест-кейсов",
  "Сквозное (E2E-01",
];
for (const n of phrases) {
  const i = xml.indexOf(n);
  console.log(i >= 0 ? "YES" : "NO ", n);
}
