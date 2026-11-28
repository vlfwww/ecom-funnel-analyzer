import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/document.xml",
  "utf8"
);
const idx = xml.indexOf("Рисунок 3.6");
console.log("idx", idx);
const window = xml.slice(Math.max(0, idx - 8000), idx + 500);
const rids = [...window.matchAll(/r:embed="(rId\d+)"/g)].map((m) => m[1]);
console.log("rids near caption", [...new Set(rids)]);
const rels = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/document.xml.rels",
  "utf8"
);
for (const id of [...new Set(rids)]) {
  const m = rels.match(new RegExp(`Id="${id}"[^>]*Target="([^"]+)"`));
  console.log(id, m ? m[1] : "missing in old rels");
}

const idx2 = xml.indexOf("Рисунок 2.5");
const window2 = xml.slice(Math.max(0, idx2 - 8000), idx2 + 200);
const rids2 = [...window2.matchAll(/r:embed="(rId\d+)"/g)].map((m) => m[1]);
console.log("rids near 2.5", [...new Set(rids2)]);
