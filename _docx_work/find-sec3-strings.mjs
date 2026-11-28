import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/sec3-live/word/document.xml",
  "utf8",
);
const needles = [
  "PostgreSQL 18",
  "PostgreSQL",
  "два независимых",
  "Список проектов",
  "Процесс обработки начинается",
  "Макеты выполнены",
  "USE-2",
  "Рисунок 3.7",
  "Как следует из рисунка 3.17",
  "Согласно алгоритму на рисунке 3.16",
  "Node.js 24 LTS, Express 5, PostgreSQL",
];
for (const n of needles) {
  let i = 0;
  let c = 0;
  while ((i = xml.indexOf(n, i)) !== -1 && c < 6) {
    const slice = xml.slice(Math.max(0, i - 80), i + n.length + 80).replace(/\s+/g, " ");
    console.log("\n==", n, "at", i);
    console.log(slice);
    i += n.length;
    c++;
  }
  if (c === 0) console.log("\nMISSING", n);
}
