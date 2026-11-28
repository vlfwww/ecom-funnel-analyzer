import fs from "fs";
const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/sec3-live/word/document.xml",
  "utf8",
);
const paras = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) => m[0]);
const ids = [];
for (let i = 1838; i <= 1892; i++) ids.push(i);
ids.push(1492, 1513, 1588, 1826, 1827, 1833, 1891, 2054, 2058, 2064, 2072, 2078, 2084, 2193, 2195, 2201, 2212);
for (const i of ids) {
  const p = paras[i];
  if (!p) continue;
  const texts = [...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((t) => t[1]);
  console.log("\n#" + i);
  texts.forEach((t, n) => console.log(" ", n, JSON.stringify(t)));
}
