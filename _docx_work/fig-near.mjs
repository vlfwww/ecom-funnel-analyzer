import fs from "node:fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/fixed-document.xml",
  "utf8"
);
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let m;
let i = 0;
while ((m = re.exec(xml))) {
  i++;
  const text = [...m[0].matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((x) => x[1]).join(" ");
  if (!m[0].includes("<w:drawing") && !/Рисунок 3\.(5|6|16|17)/.test(text)) continue;
  const d = m[0].match(/cx="(\d+)" cy="(\d+)"/);
  const size = d ? `${(d[1] / 360000).toFixed(1)}x${(d[2] / 360000).toFixed(1)}cm` : "";
  const keep = m[0].includes("keepNext") ? "KEEP" : "";
  if (size || /Рисунок 3\.(5|6|16|17)/.test(text)) {
    console.log(`${i} ${keep} ${size} ${text.replace(/\s+/g, " ").trim().slice(0, 90)}`);
  }
}
