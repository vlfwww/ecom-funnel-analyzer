import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/from-docx.xml",
  "utf8"
);
const i = xml.indexOf("представлены на рисунке 2.5");
const chunk = xml.slice(i, i + 8000);
const texts = [...chunk.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]);
console.log(texts.join("\n"));
