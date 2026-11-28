import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/document.xml",
  "utf8"
);
const idx = xml.indexOf('r:embed="rId22"');
console.log("embed idx", idx);
const chunk = xml.slice(idx - 2500, idx + 400);
const extents = [...chunk.matchAll(/cx="(\d+)" cy="(\d+)"/g)].map((m) => m[0]);
console.log(extents.join("\n"));
