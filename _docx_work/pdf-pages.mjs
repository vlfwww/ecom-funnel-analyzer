import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const pdfPath = process.argv[2];
const from = Number(process.argv[3] || 1);
const to = Number(process.argv[4] || from);
const outDir = process.argv[5];
const data = new Uint8Array(fs.readFileSync(pdfPath));
const doc = await getDocument({ data, useSystemFonts: true }).promise;
console.log("pages", doc.numPages);

for (let i = 1; i <= doc.numPages; i++) {
  const page = await doc.getPage(i);
  const content = await page.getTextContent();
  const viewport = page.getViewport({ scale: 1 });
  const items = content.items.filter((it) => it.str && it.str.trim());
  if (items.length === 0) {
    console.log(`P${i} EMPTY`);
    continue;
  }
  const ys = items.map((it) => it.transform[5]);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const text = items.map((it) => it.str).join(" ").replace(/\s+/g, " ").trim();
  const sparse = maxY - minY < viewport.height * 0.55 || text.length < 400;
  if (sparse || (i >= from && i <= to)) {
    console.log(
      `P${i} items=${items.length} y=${minY.toFixed(0)}..${maxY.toFixed(0)} h=${viewport.height.toFixed(0)} chars=${text.length} ${text.slice(0, 180)}`
    );
  }
  if (outDir && i >= from && i <= to) {
    const scale = 1.4;
    const vp = page.getViewport({ scale });
    const canvas = createCanvas(vp.width, vp.height);
    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const file = `${outDir}/p${String(i).padStart(3, "0")}.png`;
    fs.writeFileSync(file, canvas.toBuffer("image/png"));
  }
}
