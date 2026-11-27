import fs from "fs";
import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const src = process.argv[2];
const out = process.argv[3];
const scale = Number(process.argv[4] || 2);
const data = new Uint8Array(fs.readFileSync(src));
const doc = await getDocument({ data, useSystemFonts: true, disableFontFace: true }).promise;
const page = await doc.getPage(1);
const viewport = page.getViewport({ scale });
const canvas = createCanvas(viewport.width, viewport.height);
const ctx = canvas.getContext("2d");
await page.render({ canvasContext: ctx, viewport }).promise;
fs.writeFileSync(out, canvas.toBuffer("image/png"));
console.log("wrote", out, viewport.width, viewport.height);
