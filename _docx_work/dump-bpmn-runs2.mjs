import fs from "node:fs";
const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/bpmn-poster-src/unzipped/word/document.xml",
  "utf8",
);
const paras = [...xml.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map((m) => m[0]);
paras.forEach((p, i) => {
  const runs = [...p.matchAll(/<w:r[ >][\s\S]*?<\/w:r>/g)].map((m) => m[0]);
  if (!runs.length) return;
  console.log("\nPARA", i);
  for (const r of runs) {
    const t = [...r.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");
    const br = r.includes("<w:br");
    const iOn = r.includes("<w:i");
    const bOn = r.includes("<w:b");
    if (!t && !br) continue;
    console.log(`  i=${iOn} b=${bOn} br=${br} [${t}]`);
  }
});
