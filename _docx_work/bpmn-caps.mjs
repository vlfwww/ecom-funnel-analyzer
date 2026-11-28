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
const file = "d:/ucheba/4 курс/КП/docs/графика/6.11BPMN.pdf";
const data = new Uint8Array(fs.readFileSync(file));
const doc = await getDocument({
  data,
  standardFontDataUrl: pathToFileURL(fontDir).href + "/",
  disableWorker: true,
}).promise;
console.log("pages", doc.numPages, "page0", (await doc.getPage(1)).getViewport({ scale: 1 }).width);
for (let i = 1; i <= doc.numPages; i++) {
  const page = await doc.getPage(i);
  const content = await page.getTextContent();
  const text = content.items.map((it) => it.str).join(" ");
  console.log("page", i, text.slice(0, 2500));
}
