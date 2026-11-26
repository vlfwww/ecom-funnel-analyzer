import fs from "node:fs";
const xml = fs.readFileSync("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_cur/word/document.xml", "utf8");
const i = xml.indexOf("СПИСОК ИСПОЛЬЗОВАННЫХ");
const slice = xml.slice(i, i + 12000);
const paras = [...slice.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) => m[0]);
for (const p of paras.slice(0, 8)) {
  const text = [...p.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("|");
  const num = p.includes("numPr");
  console.log(num ? "NUM" : "   ", text.slice(0, 180));
}
console.log("paras", paras.length);
const gost = (xml.match(/ГОСТ/g) || []).length;
console.log("gost mentions", gost);
const rids = [...xml.matchAll(/Id="rId(\d+)"/g)].map((m) => Number(m[1]));
const rels = fs.readFileSync("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_cur/word/_rels/document.xml.rels", "utf8");
const rids2 = [...rels.matchAll(/Id="rId(\d+)"/g)].map((m) => Number(m[1]));
console.log("max rid doc", Math.max(...rids, 0), "rels", Math.max(...rids2));
console.log("rId26 count", (xml.match(/r:embed="rId26"/g) || []).length);
