import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const pdfjsPath = path.resolve(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/pdfjs-tmp/node_modules/pdfjs-dist/legacy/build/pdf.mjs"
);
const pdfjs = await import(pathToFileURL(pdfjsPath).href);
const { getDocument } = pdfjs;

const outDir = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/poster-shots");
fs.mkdirSync(outDir, { recursive: true });

const files = [
  ["user", "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/6.2_Архитектура.pdf"],
  ["example", "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/ГРАФИКА ПРИМЕРЫ/Архитектура_программного_средства_плакат,_1_лист_формата_А3.pdf"],
  ["data", "d:/ucheba/4 курс/КП/docs/2/6.3_Модель_данных.pdf"],
  ["logic", "d:/ucheba/4 курс/КП/docs/2/6.4_Бизнес-логика.pdf"],
  ["ui", "d:/ucheba/4 курс/КП/docs/2/6.5_Интерфейсы_и_интеграция.pdf"],
];

const fontDir = path.resolve(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/pdfjs-tmp/node_modules/pdfjs-dist/standard_fonts/"
);
const cmapDir = path.resolve(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/pdfjs-tmp/node_modules/pdfjs-dist/cmaps/"
);

for (const [name, file] of files) {
  const data = new Uint8Array(fs.readFileSync(file));
  const doc = await getDocument({
    data,
    standardFontDataUrl: pathToFileURL(fontDir).href + "/",
    cMapUrl: pathToFileURL(cmapDir).href + "/",
    cMapPacked: true,
    disableWorker: true,
  }).promise;
  console.log(name, "pages", doc.numPages);
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 1.2 });
    const canvasFactory = doc.canvasFactory;
    const canvasAndContext = canvasFactory.create(viewport.width, viewport.height);
    await page.render({
      canvasContext: canvasAndContext.context,
      viewport,
      canvas: canvasAndContext.canvas,
    }).promise;
    const out = path.join(outDir, `${name}-${i}.png`);
    fs.writeFileSync(out, canvasAndContext.canvas.toBuffer("image/png"));
    console.log(" wrote", out, canvasAndContext.canvas.width, canvasAndContext.canvas.height);
  }
}
