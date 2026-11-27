import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note/word/document.xml",
  "utf8"
);
const rels = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note/word/_rels/document.xml.rels",
  "utf8"
);
const relMap = {};
for (const m of rels.matchAll(/Id="([^"]+)"[^>]*Target="([^"]+)"/g)) relMap[m[1]] = m[2];

const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let i = 0;
let m;
const hits = [];
while ((m = re.exec(xml))) {
  const p = m[0];
  const texts = [...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((t) =>
    t[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  );
  const text = texts.join("");
  const blips = [...p.matchAll(/r:embed="([^"]+)"/g)].map((b) => relMap[b[1]] || b[1]);
  if (/Рисунок 3\.|Таблица 3\.1[0-4]|3\.1 Разработка/.test(text) || blips.length) {
    if (/Рисунок|Таблица 3\.|3\.1 |embed/.test(text) || (blips.length && i > 900 && i < 1600)) {
      hits.push({ i, text: text.slice(0, 180), blips });
    }
  }
  i++;
}
const filtered = hits.filter(
  (h) =>
    /Рисунок 3\.|3\.1 Разработка|Архитектура/.test(h.text) ||
    (h.blips.length && h.i > 940 && h.i < 1520)
);
console.log(filtered.map((h) => `${h.i}\t${h.blips.join(",")}\t${h.text}`).join("\n"));
