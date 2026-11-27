import fs from "node:fs";
const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live/word/document.xml",
  "utf8",
);
const idx = xml.indexOf('r:embed="rId29"');
const slice = xml.slice(idx - 1200, idx + 200);
const extents = [...slice.matchAll(/cx="(\d+)" cy="(\d+)"/g)].map((m) => {
  const cx = (Number(m[1]) / 914400) * 2.54;
  const cy = (Number(m[2]) / 914400) * 2.54;
  return `${cx.toFixed(2)} x ${cy.toFixed(2)} cm`;
});
console.log(extents.join("\n"));
