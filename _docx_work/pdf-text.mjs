import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const path = process.argv[2];
const data = new Uint8Array(
  await import("fs").then((fs) => fs.readFileSync(path))
);
const doc = await getDocument({ data, useSystemFonts: true }).promise;
console.log("pages", doc.numPages);
for (let i = 1; i <= doc.numPages; i++) {
  const page = await doc.getPage(i);
  const viewport = page.getViewport({ scale: 1 });
  console.log("page", i, "size", viewport.width.toFixed(0), viewport.height.toFixed(0));
  const content = await page.getTextContent();
  const text = content.items.map((it) => it.str).join(" ");
  console.log(text);
}
