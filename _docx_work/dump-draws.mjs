import fs from "node:fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-document.xml",
  "utf8"
);
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let m;
let i = 0;
while ((m = re.exec(xml))) {
  i++;
  if (!m[0].includes("<w:drawing")) continue;
  const text = [...m[0].matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((x) => x[1]).join(" ");
  const dims = [...m[0].matchAll(/cx="(\d+)" cy="(\d+)"/g)];
  const d = dims[0];
  if (!d) continue;
  console.log(
    `${i} ${(d[1] / 360000).toFixed(2)} x ${(d[2] / 360000).toFixed(2)} cm  ${text.slice(0, 60)}`
  );
}
