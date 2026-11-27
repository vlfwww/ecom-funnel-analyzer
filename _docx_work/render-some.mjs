import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const pages = process.argv.slice(2).map(Number);
const data = new Uint8Array(
  fs.readFileSync("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/note-edit.pdf")
);
const doc = await getDocument({ data, useSystemFonts: true }).promise;
const dir = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/pdf-pages";
for (const i of pages) {
  const page = await doc.getPage(i);
  const vp = page.getViewport({ scale: 1.25 });
  const canvas = createCanvas(vp.width, vp.height);
  await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
  const file = `${dir}/f${String(i).padStart(3, "0")}.png`;
  fs.writeFileSync(file, canvas.toBuffer("image/png"));
  console.log(file);
}
