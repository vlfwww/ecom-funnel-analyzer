import fs from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const data = new Uint8Array(
  fs.readFileSync("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/note-fixed.pdf")
);
const doc = await getDocument({ data, useSystemFonts: true }).promise;
console.log("pages", doc.numPages);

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

for (let i = 77; i <= 96; i++) {
  const page = await doc.getPage(i);
  const content = await page.getTextContent();
  const lines = linesOf(content.items).filter((l) => l.text);
  const top = lines.slice(0, 2).map((l) => l.text).join(" | ");
  const bot = lines.slice(-1)[0];
  const cont = lines.filter((l) => l.text.includes("Продолжение таблицы") || l.text.startsWith("Таблица "));
  const gap = bot ? bot.y : 0;
  const flag = gap > 280 ? " GAP" : "";
  const contInfo = cont.map((l) => `y${l.y}:${l.text.slice(0, 40)}`).join(" ; ");
  console.log(`P${i}${flag} bottom=${gap} ${contInfo}`);
  console.log("  T", top.slice(0, 170));
  console.log("  B", (bot?.text || "").slice(0, 170));
}
