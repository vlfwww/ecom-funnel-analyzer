import fs from "node:fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-document.xml",
  "utf8"
);

function textOf(block) {
  return [...block.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)]
    .map((m) => m[1])
    .join("")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

const re = /<w:p[ >][\s\S]*?<\/w:p>|<w:tbl[ >][\s\S]*?<\/w:tbl>/g;
const blocks = [];
let m;
while ((m = re.exec(xml))) {
  const raw = m[0];
  const kind = raw.startsWith("<w:tbl") ? "TBL" : "P";
  const style = (raw.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] || "";
  const text = textOf(raw);
  const rows = kind === "TBL" ? (raw.match(/<w:tr[ >]/g) || []).length : 0;
  const pageBr = (raw.match(/w:type="page"/g) || []).length;
  const pageBefore = raw.includes("w:pageBreakBefore");
  const keepNext = raw.includes("<w:keepNext");
  const keepLines = raw.includes("<w:keepLines");
  const cantSplit = kind === "TBL" ? (raw.match(/<w:cantSplit/g) || []).length : 0;
  const before = (raw.match(/w:before="(\d+)"/g) || []).map((s) => Number(s.match(/\d+/)[0]));
  const maxBefore = before.length ? Math.max(...before) : 0;
  blocks.push({ kind, style, text, rows, pageBr, pageBefore, keepNext, keepLines, cantSplit, maxBefore });
}

const start = blocks.findIndex(
  (b) => b.style === "1" && b.text.includes("ПРОЕКТИРОВАНИЕ И РЕАЛИЗАЦИЯ ПРОГРАММНОГО РЕШЕНИЯ")
);
const end = blocks.findIndex(
  (b, i) => i > start && b.style === "1" && b.text.includes("ТЕСТИРОВАНИЕ И ПРОВЕРКА")
);
console.log("section3", start, end, "blocks", end - start);

const lines = [];
for (let i = start; i < end; i++) {
  const b = blocks[i];
  const flags = [
    b.pageBr ? "PAGEBR" : "",
    b.pageBefore ? "PGBEFORE" : "",
    b.keepNext ? "KEEPNEXT" : "",
    b.keepLines ? "KEEPLINES" : "",
    b.cantSplit ? `CANSPLIT:${b.cantSplit}` : "",
    b.maxBefore > 200 ? `BEFORE:${b.maxBefore}` : "",
  ]
    .filter(Boolean)
    .join(",");
  const interesting =
    b.kind === "TBL" ||
    b.pageBr ||
    b.pageBefore ||
    /^Таблица /.test(b.text) ||
    /^Продолжение таблицы/.test(b.text) ||
    /^3(\.\d+)* /.test(b.text) ||
    /^Рисунок /.test(b.text) ||
    b.maxBefore > 200 ||
    (b.kind === "P" && b.text.length < 2);
  if (!interesting && !flags.includes("PAGE")) continue;
  const label = b.kind === "TBL" ? `TBL rows=${b.rows}` : `[${b.style}] ${b.text.slice(0, 130)}`;
  lines.push(`${String(i).padStart(4)} ${flags.padEnd(28)} ${label}`);
}
console.log(lines.join("\n"));
console.log("---counts---");
const sec = blocks.slice(start, end);
console.log("pageBr", sec.reduce((n, b) => n + b.pageBr, 0));
console.log("continuations", sec.filter((b) => b.text.startsWith("Продолжение таблицы")).length);
console.log("captions", sec.filter((b) => b.text.startsWith("Таблица ")).map((b) => b.text.slice(0, 40)));
