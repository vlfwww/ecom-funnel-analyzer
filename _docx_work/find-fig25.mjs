import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/from-docx.xml",
  "utf8"
);
const rels = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/document.xml.rels",
  "utf8"
);
const idx = xml.indexOf("Рисунок 2.5");
console.log("idx", idx);
const window = xml.slice(Math.max(0, idx - 12000), idx + 300);
const rids = [...window.matchAll(/r:embed="(rId\d+)"/g)].map((m) => m[1]);
console.log("rids", [...new Set(rids)]);
for (const id of [...new Set(rids)]) {
  const m = rels.match(new RegExp(`Id="${id}"[^>]*Target="([^"]+)"`));
  console.log(id, m ? m[1] : "missing");
}
const i2 = xml.indexOf("Логическая модель данных");
console.log("text idx", i2);
const bit = xml.slice(i2, i2 + 2500);
const texts = [...bit.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]);
console.log(texts.join(" | "));
