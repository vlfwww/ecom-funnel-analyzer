import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/from-docx.xml",
  "utf8"
);
const rels = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/document.xml.rels",
  "utf8"
);
let from = 0;
let n = 0;
while (n < 8) {
  const i = xml.indexOf("2.5", from);
  if (i < 0) break;
  const slice = xml.slice(Math.max(0, i - 80), i + 80).replace(/<[^>]+>/g, "");
  if (/рис/i.test(slice) || /Рисунок/.test(xml.slice(i - 200, i + 40))) {
    console.log("---", i, slice.replace(/\s+/g, " "));
    n++;
  }
  from = i + 3;
}
const anchor = xml.indexOf("представлены на рисунке 2.5");
console.log("anchor", anchor);
const window = xml.slice(anchor - 15000, anchor + 400);
const rids = [...window.matchAll(/r:embed="(rId\d+)"/g)].map((m) => m[1]);
console.log("rids before text", [...new Set(rids)]);
const windowAfter = xml.slice(anchor, anchor + 20000);
const ridsAfter = [...windowAfter.matchAll(/r:embed="(rId\d+)"/g)].map((m) => m[1]);
console.log("rids after text", [...new Set(ridsAfter)].slice(0, 6));
for (const id of [...new Set([...rids, ...ridsAfter])].slice(0, 8)) {
  const m = rels.match(new RegExp(`Id="${id}"[^>]*Target="([^"]+)"`));
  console.log(id, m ? m[1] : "missing");
}
