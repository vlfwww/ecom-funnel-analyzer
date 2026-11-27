import fs from "node:fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-document.xml",
  "utf8"
);
const re = /<w:p[ >][\s\S]*?<\/w:p>|<w:tbl[ >][\s\S]*?<\/w:tbl>/g;
const blocks = [];
let m;
while ((m = re.exec(xml))) blocks.push(m[0]);

function textOf(raw) {
  return [...raw.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)]
    .map((x) => x[1])
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

for (let i = 516; i <= 550; i++) {
  const raw = blocks[i];
  if (!raw) continue;
  const kind = raw.startsWith("<w:tbl") ? "TBL" : "P";
  const text = textOf(raw).slice(0, 70);
  const pPr = (raw.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [""])[0];
  const spacing = (pPr.match(/<w:spacing[^/]*\/>/) || [""])[0];
  const jc = (pPr.match(/<w:jc[^/]*\/>/) || [""])[0];
  const ind = (pPr.match(/<w:ind[^/]*\/>/) || [""])[0];
  const keep = pPr.includes("keepNext") ? "KEEP" : "";
  const style = (pPr.match(/pStyle w:val="([^"]+)"/) || [])[1] || "";
  const drawing = [...raw.matchAll(/cx="(\d+)" cy="(\d+)"/g)].map(
    (d) => `${(d[1] / 360000).toFixed(1)}x${(d[2] / 360000).toFixed(1)}cm`
  );
  const sz = (raw.match(/w:sz w:val="(\d+)"/) || [])[1] || "";
  const br = raw.includes('w:type="page"') ? "PAGE" : "";
  console.log(
    `${i} ${kind} ${style} ${keep} ${br} sz=${sz} ${spacing} ${jc} draw=${drawing[0] || ""} | ${text}`
  );
}
