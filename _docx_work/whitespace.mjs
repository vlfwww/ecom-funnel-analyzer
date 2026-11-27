import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const data = new Uint8Array(
  fs.readFileSync("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/note-edit.pdf"),
);
const doc = await getDocument({ data, useSystemFonts: true }).promise;
const pages = [75, 76, 80, 81];
for (const i of pages) {
  const page = await doc.getPage(i);
  const vp = page.getViewport({ scale: 1 });
  const canvas = createCanvas(vp.width, vp.height);
  const ctx = canvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let last = 0;
  const w = canvas.width;
  const h = canvas.height;
  for (let y = h - 1; y >= 0; y--) {
    let ink = false;
    for (let x = 40; x < w - 40; x += 3) {
      const o = (y * w + x) * 4;
      if (img.data[o] < 245 || img.data[o + 1] < 245 || img.data[o + 2] < 245) {
        ink = true;
        break;
      }
    }
    if (ink) {
      last = y;
      break;
    }
  }
  const blankMm = ((h - last) / h) * 297;
  console.log(`p${i} contentEnds=${last}/${h} blankBottom≈${blankMm.toFixed(0)}mm`);
}
