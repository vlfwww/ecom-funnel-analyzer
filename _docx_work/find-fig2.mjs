import fs from "node:fs";
const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live/word/document.xml",
  "utf8",
);
const marker = "Рисунок 3.13";
let from = 0;
let n = 0;
while (true) {
  const idx = xml.indexOf(marker, from);
  if (idx < 0) break;
  n++;
  const back = xml.slice(Math.max(0, idx - 2500), idx);
  const embeds = [...back.matchAll(/r:embed="(rId\d+)"/g)].map((m) => m[1]);
  console.log("occ", n, "idx", idx, "last embeds", embeds.slice(-3));
  from = idx + marker.length;
}
