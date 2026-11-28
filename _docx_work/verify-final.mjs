import fs from "fs";
const xml = fs.readFileSync(
  "_docx_work/extract/sec3-live/word/document.xml",
  "utf8",
);
const paras = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) =>
  [...m[0].matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)]
    .map((t) => t[1])
    .join(""),
);
for (const n of [
  "Горизонтальная прокрутка",
  "ГОСТ 19.701",
  "PostgreSQL 18",
  "одно приложение",
  "Рисунок 3.14",
]) {
  const hit = paras.find((p) => p.includes(n));
  console.log(hit ? "OK" : "MISS", n);
  if (hit) console.log(" ", hit.slice(0, 140));
}
console.log("pg16", paras.filter((p) => p.includes("PostgreSQL 16")).length);
