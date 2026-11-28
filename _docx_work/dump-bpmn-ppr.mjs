import fs from "node:fs";
const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/bpmn-poster-src/unzipped/word/document.xml",
  "utf8",
);
const paras = [...xml.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map((m) => m[0]);
paras.forEach((p, i) => {
  const pPr = (p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || ["none"])[0];
  const firstRpr = (p.match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || ["none"])[0];
  console.log("\nPARA", i);
  console.log(pPr.slice(0, 800));
  console.log("RPR", firstRpr.slice(0, 500));
});
