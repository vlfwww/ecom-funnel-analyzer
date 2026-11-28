import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const pdfjsPath = path.resolve(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/node_modules/pdfjs-dist/legacy/build/pdf.mjs",
);
const { getDocument } = await import(pathToFileURL(pdfjsPath).href);
const file = process.argv[2];
const data = new Uint8Array(fs.readFileSync(file));
const doc = await getDocument({ data, disableWorker: true, verbosity: 0 }).promise;
console.log("pages", doc.numPages);
for (let i = 1; i <= doc.numPages; i++) {
  const page = await doc.getPage(i);
  const vp = page.getViewport({ scale: 1 });
  console.log("page", i, "size", vp.width.toFixed(1), vp.height.toFixed(1));
  const content = await page.getTextContent();
  const text = content.items.map((it) => ("str" in it ? it.str : "")).join(" ");
  console.log(text);
}
