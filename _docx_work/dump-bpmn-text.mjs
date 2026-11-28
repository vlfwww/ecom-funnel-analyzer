import fs from "node:fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/bpmn-poster-src/unzipped/word/document.xml",
  "utf8",
);
const texts = [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]);
console.log(texts.join("\n"));
console.log("--- sect ---");
const sect = xml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>/);
console.log(sect ? sect[0] : "none");
console.log("--- fonts in runs ---");
const rFonts = [...xml.matchAll(/w:ascii="([^"]+)"/g)].map((m) => m[1]);
console.log([...new Set(rFonts)].join(", "));
