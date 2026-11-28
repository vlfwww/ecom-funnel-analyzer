import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/sec3-live/word/document.xml",
  "utf8",
);
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let i = 0;
let m;
const keys = [
  "PostgreSQL",
  "независим",
  "Список проектов",
  "экрана проекта",
  "USE-2",
  "USE",
  "Макеты выполнены",
  "Процесс обработки",
  "Согласно алгоритму",
  "Как следует из рисунка 3.17",
  "3.7.1",
  "3.5.1",
  "3.5.4",
  "Настройки проекта",
  "Friction Score",
  "дашборда",
];
while ((m = re.exec(xml))) {
  const p = m[0];
  const texts = [...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((t) => t[1]);
  const text = texts.join("");
  if (keys.some((k) => text.includes(k)) && i > 1100 && i < 2300) {
    console.log("\n#" + i + " runs=" + texts.length);
    console.log(text.slice(0, 500));
    if (texts.length > 1 && texts.length < 8) console.log("RUNS", texts.map((t) => JSON.stringify(t.slice(0, 80))));
  }
  i++;
}
console.log("total", i);
