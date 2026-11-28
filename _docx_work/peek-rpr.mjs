import fs from "fs";
const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/sec3-live/word/document.xml",
  "utf8",
);
const paras = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) => m[0]);
for (const i of [1826, 2054, 2193, 2195, 1492]) {
  const p = paras[i];
  const runs = [...p.matchAll(/<w:r[ >][\s\S]*?<\/w:r>/g)].slice(0, 4);
  console.log("\n#", i);
  for (const r of runs) {
    const t = (r[0].match(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/) || [])[1];
    const b = r[0].includes("<w:b/>") || r[0].includes("<w:b ");
    const iCs = r[0].includes("<w:i/>") || r[0].includes("<w:i ");
    console.log(b ? "B" : "-", iCs ? "I" : "-", JSON.stringify(t));
  }
}
