import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const pdfjsPath = path.resolve(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/pdfjs-tmp/node_modules/pdfjs-dist/legacy/build/pdf.mjs"
);
const { getDocument } = await import(pathToFileURL(pdfjsPath).href);
const fontDir = path.resolve(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/pdfjs-tmp/node_modules/pdfjs-dist/standard_fonts/"
);
const file = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/6.2_Архитектура.pdf";
const data = new Uint8Array(fs.readFileSync(file));
const doc = await getDocument({
  data,
  standardFontDataUrl: pathToFileURL(fontDir).href + "/",
  disableWorker: true,
}).promise;
const page = await doc.getPage(1);
const content = await page.getTextContent();
const fonts = new Map();
for (const item of content.items) {
  if (!item.str || !item.str.trim()) continue;
  const key = item.fontName || "?";
  if (!fonts.has(key)) fonts.set(key, []);
  fonts.get(key).push(item.str);
}
for (const item of content.items) {
  if (!item.str || !item.str.trim()) continue;
  const h = Math.abs(item.transform?.[3] || item.height || 0);
  if (
    item.str.startsWith("Архитектура") ||
    item.str.startsWith("Рисунок") ||
    item.str.startsWith("Узел")
  ) {
    console.log(item.fontName, "h", h.toFixed(2), "y", item.transform[5].toFixed(1), JSON.stringify(item.str));
  }
}
const view = page.getViewport({ scale: 1 });
console.log("\npage", view.width, view.height);
