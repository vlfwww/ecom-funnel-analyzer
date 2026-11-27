import fs from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const data = new Uint8Array(
  fs.readFileSync("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/note-live.pdf")
);
const doc = await getDocument({ data, useSystemFonts: true }).promise;
const from = Number(process.argv[2] || 42);
const to = Number(process.argv[3] || 76);

function linesOf(items) {
  const rows = new Map();
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    const y = Math.round(it.transform[5]);
    const key = [...rows.keys()].find((k) => Math.abs(k - y) < 3);
    const use = key ?? y;
    if (!rows.has(use)) rows.set(use, []);
    rows.get(use).push(it);
  }
  return [...rows.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([y, its]) => ({
      y,
      text: its
        .sort((a, b) => a.transform[4] - b.transform[4])
        .map((it) => it.str)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim(),
    }));
}

for (let i = from; i <= to; i++) {
  const page = await doc.getPage(i);
  const content = await page.getTextContent();
  const lines = linesOf(content.items).filter((l) => l.text);
  const top = lines.slice(0, 2).map((l) => l.text).join(" | ");
  const bot = lines.slice(-2).map((l) => l.text).join(" | ");
  const gap = lines.length ? (lines[lines.length - 1].y).toFixed(0) : "-";
  console.log(`P${i} bottomY=${gap} lines=${lines.length}`);
  console.log("  TOP:", top.slice(0, 200));
  console.log("  BOT:", bot.slice(0, 200));
}
