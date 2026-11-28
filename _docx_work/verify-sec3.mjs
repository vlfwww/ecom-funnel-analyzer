import fs from "fs";
const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/sec3-live/word/document.xml",
  "utf8",
);
const paras = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) =>
  [...m[0].matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((t) => t[1]).join(""),
);
const needles = [
  "одно приложение",
  "без отдельного экрана",
  "Главная и каталог",
  "ИИ-помощник",
  "PostgreSQL 16",
  "PostgreSQL 18",
  "ГОСТ 19.701",
  "1440, 768 и 390",
  "Интерфейс кабинета",
  "Сервис помощника размещен",
  "широкая таблица сессий",
];
for (const n of needles) {
  const hit = paras.find((p) => p.includes(n));
  console.log(hit ? "OK" : "MISS", n, hit ? hit.slice(0, 110) : "");
}
console.log("unclosed t", (xml.match(/<w:t/g) || []).length, (xml.match(/<\/w:t>/g) || []).length);
console.log("18 left near postgres", (xml.match(/PostgreSQL<\/w:t>[\s\S]{0,200}18/g) || []).length);
