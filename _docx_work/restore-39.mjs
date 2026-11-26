import fs from "node:fs";

const xmlPath = "D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_cur/word/document.xml";
const bakPath = "D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_bak/word/document.xml";

function blocks(xml) {
  const re = /<w:p[ >][\s\S]*?<\/w:p>|<w:tbl[ >][\s\S]*?<\/w:tbl>/g;
  const out = [];
  let m;
  while ((m = re.exec(xml))) {
    const kind = m[0].startsWith("<w:tbl") ? "TBL" : "P";
    const text = [...m[0].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("").replace(/\s+/g, " ").trim();
    const rows = kind === "TBL" ? (m[0].match(/<w:tr[ >]/g) || []).length : 0;
    out.push({ kind, text, rows, xml: m[0], start: m.index, end: m.index + m[0].length });
  }
  return out;
}

const curXml = fs.readFileSync(xmlPath, "utf8");
const bakXml = fs.readFileSync(bakPath, "utf8");
const cur = blocks(curXml);
const bak = blocks(bakXml);
const ci = cur.findIndex((b) => b.text.startsWith("Таблица 3.9"));
const bi = bak.findIndex((b) => b.text.startsWith("Таблица 3.9"));
const table = cur[ci + 1];
const part1 = bak[bi + 1];
const cont = bak[bi + 2];
const part2 = bak[bi + 3];
if (table.kind !== "TBL" || table.rows !== 12) throw new Error("current 3.9 " + table.kind + table.rows);
if (part1.kind !== "TBL" || part1.rows !== 8) throw new Error("bak part1");
if (!cont.text.startsWith("Продолжение таблицы 3.9")) throw new Error(cont.text);
if (part2.kind !== "TBL" || part2.rows !== 6) throw new Error("bak part2");
const xml = curXml.slice(0, table.start) + part1.xml + cont.xml + part2.xml + curXml.slice(table.end);
if ((xml.match(/Продолжение таблицы 3\.9/g) || []).length !== 1) throw new Error("cont count");
fs.writeFileSync(xmlPath, xml);
console.log("table 3.9 split restored");
