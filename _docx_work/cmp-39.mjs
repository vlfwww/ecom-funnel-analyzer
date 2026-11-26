import fs from "node:fs";

function blocks(file) {
  const xml = fs.readFileSync(file, "utf8");
  const re = /<w:p[ >][\s\S]*?<\/w:p>|<w:tbl[ >][\s\S]*?<\/w:tbl>/g;
  const out = [];
  let m;
  while ((m = re.exec(xml))) {
    const kind = m[0].startsWith("<w:tbl") ? "TBL" : "P";
    const rows = kind === "TBL"
      ? [...m[0].matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)].map((r) =>
          [...r[0].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("").replace(/\s+/g, " ").trim(),
        )
      : [];
    const text = [...m[0].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("").replace(/\s+/g, " ").trim();
    out.push({ kind, text, rows, xml: m[0], start: m.index, end: m.index + m[0].length });
  }
  return out;
}

function rowkey(rows) {
  return rows.map((r) => r.slice(0, 80));
}

const cur = blocks("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_cur/word/document.xml");
const bak = blocks("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_bak/word/document.xml");
const ci = cur.findIndex((b) => b.text.startsWith("Таблица 3.9"));
const bi = bak.findIndex((b) => b.text.startsWith("Таблица 3.9"));
console.log("CUR rows", cur[ci + 1].rows.length);
cur[ci + 1].rows.forEach((r, i) => console.log(i, r.slice(0, 100)));
console.log("--- BAK ---");
console.log("part", bak[bi + 1].rows.length, "cont", bak[bi + 2].text, "part2", bak[bi + 3].rows.length);
bak[bi + 1].rows.forEach((r, i) => console.log("A", i, r.slice(0, 100)));
bak[bi + 3].rows.forEach((r, i) => console.log("B", i, r.slice(0, 100)));

const c4 = cur.findIndex((b) => b.text.startsWith("Таблица 4.6"));
const b4 = bak.findIndex((b) => b.text.startsWith("Таблица 4.6"));
console.log("\nCUR 4.6 following kinds");
for (let k = 0; k < 6; k++) console.log(k, cur[c4 + k].kind, cur[c4 + k].text.slice(0, 70), cur[c4 + k].rows.length || "");
console.log("BAK 4.6 following");
for (let k = 0; k < 8; k++) console.log(k, bak[b4 + k].kind, bak[b4 + k].text.slice(0, 70), bak[b4 + k].rows.length || "");
