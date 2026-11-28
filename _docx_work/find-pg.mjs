import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/document.xml",
  "utf8"
);
const paras = xml.split(/<w:p[ >]/);
const texts = [];
for (const p of paras) {
  const bits = [...p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]);
  const t = bits.join("");
  if (t.includes("PostgreSQL") || t.includes("postgres")) texts.push(t.slice(0, 240));
}
console.log(texts.join("\n---\n"));
