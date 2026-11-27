import fs from "node:fs";

function caps(file) {
  const xml = fs.readFileSync(file, "utf8");
  const texts = [...xml.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]);
  const hits = texts.filter(
    (t) => t.includes("Продолжение таблицы") || /^Таблица \d/.test(t.trim())
  );
  const pageBr = (xml.match(/w:type="page"/g) || []).length;
  const pbb = (xml.match(/w:pageBreakBefore/g) || []).length;
  return { hits, pageBr, pbb };
}

const a = caps("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/before-document.xml");
const b = caps("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-document.xml");
console.log("BEFORE pageBr", a.pageBr, "pbb", a.pbb);
a.hits.forEach((t) => console.log(" B", t.slice(0, 100)));
console.log("LIVE pageBr", b.pageBr, "pbb", b.pbb);
b.hits.forEach((t) => console.log(" L", t.slice(0, 100)));
