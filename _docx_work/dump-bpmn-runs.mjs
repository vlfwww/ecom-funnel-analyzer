import fs from "node:fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/bpmn-poster-src/unzipped/word/document.xml",
  "utf8",
);
const paras = xml.split(/<w:p[ >]/).slice(1);
let n = 0;
for (const p of paras) {
  const body = p.split("</w:p>")[0];
  const texts = [...body.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]);
  if (!texts.length && !body.includes("<w:drawing")) continue;
  const sz = [...body.matchAll(/<w:sz w:val="(\d+)"/g)].map((m) => m[1]);
  const italic = body.includes("<w:i/>") || body.includes("<w:i ");
  const bold = body.includes("<w:b/>") || body.includes("<w:b ");
  const jc = (body.match(/<w:jc w:val="([^"]+)"/) || [])[1] || "";
  const drawing = body.includes("<w:drawing");
  const extent = [...body.matchAll(/cx="(\d+)" cy="(\d+)"/g)].map((m) => `${m[1]}x${m[2]}`);
  n++;
  console.log(
    `#${n} jc=${jc} bold=${bold} italic=${italic} sz=${[...new Set(sz)].join(",")} draw=${drawing} ext=${extent.join(";")}`,
  );
  console.log("  ", texts.join(" | "));
}
