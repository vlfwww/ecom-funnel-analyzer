import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/packed-check/word/document.xml",
  "utf8",
);
const start = xml.lastIndexOf("2 ИССЛЕДОВАНИЕ");
const end = xml.indexOf("3 ПРОЕКТИРОВАНИЕ", start);
const body = xml.slice(start, end).replace(/<[^>]+>/g, "");
const checks = [
  "CatBoost",
  "Prisma",
  "Менеджер продукта",
  "видеозапис",
  "UX-аналитик",
  "UC-15",
  "UC-1",
  "Рисунок 2.3",
  "Рисунок 2.4",
  "Рисунок 2.5",
  "Рисунок 2.6",
  "Покупатель",
  "тепловая карта",
  "полносвязн",
];
for (const w of checks) {
  const n = body.split(w).length - 1;
  console.log(n, w);
}
console.log("section chars", body.length);
const svg = fs.readFileSync(
  "_docx_work/extract/packed-check/word/media/image2.svg",
  "utf8",
);
const svg4 = fs.readFileSync(
  "_docx_work/extract/packed-check/word/media/image4.svg",
  "utf8",
);
const svg6 = fs.readFileSync(
  "_docx_work/extract/packed-check/word/media/image6.svg",
  "utf8",
);
console.log("as-is pool", svg.includes("Покупатель") && svg.includes("Аналитик"));
console.log("to-be", svg4.includes("Программное") && svg4.includes("Микросервис"));
console.log("pipeline catboost", svg6.includes("CatBoost"), "nn", svg6.includes("нейросет"));
const png = fs.statSync("_docx_work/extract/packed-check/word/media/image7.png");
console.log("uc png", png.size);
