import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/document.xml",
  "utf8"
);
const paras = xml.split(/<w:p[ >]/);
const texts = [];
for (const p of paras) {
  const bits = [...p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]);
  const t = bits
    .join("")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"');
  if (t.trim()) texts.push(t);
}
const hits = texts
  .map((t, i) => ({ i, t }))
  .filter((x) => x.t.includes("3.3") || x.t.includes("Рисунок 3.6") || x.t.includes("физическ"));
fs.writeFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/sec33-hits.txt",
  hits.map((x) => String(x.i).padStart(4, "0") + " " + x.t.slice(0, 220)).join("\n"),
  "utf8"
);
const start = texts.findIndex(
  (t, i) => i > 400 && t.includes("3.3 Разработка информационной")
);
const end = texts.findIndex((t, i) => i > start && /^3\.4 /.test(t));
const slice = texts.slice(start, end > 0 ? end : start + 160);
fs.writeFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/sec33.txt",
  slice.map((t, i) => String(i).padStart(3, "0") + " " + t).join("\n"),
  "utf8"
);
console.log("start", start, "end", end, "slice", slice.length, "total", texts.length);

const figStart = texts.findIndex((t) => t.includes("2.4.4"));
const figEnd = texts.findIndex((t, i) => i > figStart && t.includes("2.4.6"));
fs.writeFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/sec244.txt",
  texts
    .slice(figStart, figEnd > 0 ? figEnd : figStart + 40)
    .map((t, i) => String(i).padStart(3, "0") + " " + t)
    .join("\n"),
  "utf8"
);
