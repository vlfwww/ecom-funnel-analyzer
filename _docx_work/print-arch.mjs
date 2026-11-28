import { chromium } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const html = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/arch-poster.html");
const pdf = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/6.2_Архитектура.pdf");

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
await page.pdf({
  path: pdf,
  width: "420mm",
  height: "297mm",
  printBackground: true,
  margin: { top: "0", right: "0", bottom: "0", left: "0" },
});
await browser.close();
console.log("pdf", fs.statSync(pdf).size);

const pdfjsPath = path.resolve(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/pdfjs-tmp/node_modules/pdfjs-dist/legacy/build/pdf.mjs"
);
const { getDocument } = await import(pathToFileURL(pdfjsPath).href);
const fontDir = path.resolve(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/pdfjs-tmp/node_modules/pdfjs-dist/standard_fonts/"
);
const data = new Uint8Array(fs.readFileSync(pdf));
const doc = await getDocument({
  data,
  standardFontDataUrl: pathToFileURL(fontDir).href + "/",
  disableWorker: true,
}).promise;
const p = await doc.getPage(1);
const viewport = p.getViewport({ scale: 1.6 });
const canvasAndContext = doc.canvasFactory.create(viewport.width, viewport.height);
await p.render({ canvasContext: canvasAndContext.context, viewport, canvas: canvasAndContext.canvas }).promise;
const png = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/poster-shots/arch-new.png");
fs.writeFileSync(png, canvasAndContext.canvas.toBuffer("image/png"));
console.log("png", viewport.width, viewport.height);
