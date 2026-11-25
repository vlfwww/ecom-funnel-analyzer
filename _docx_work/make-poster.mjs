import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screens = path.join(__dirname, "screens");
const outPdf = path.resolve(__dirname, "..", "Плакат_6.6_Скриншоты_рабочих_окон.pdf");
const outHtml = path.join(__dirname, "poster.html");

function dataUrl(file) {
  const buf = fs.readFileSync(path.join(screens, file));
  return `data:image/png;base64,${buf.toString("base64")}`;
}

const figures = [
  { file: "fig-3.7-catalog.png", caption: "Рисунок 3.7 – Макет экрана «Каталог»" },
  { file: "fig-3.8-checkout.png", caption: "Рисунок 3.8 – Макет экрана «Оформление заказа»" },
  { file: "fig-3.9-analytics.png", caption: "Рисунок 3.9 – Макет экрана «Аналитика поведения»" },
  { file: "fig-3.10-heatmap.png", caption: "Рисунок 3.10 – Макет экрана «Тепловая карта и воспроизведение»" },
  { file: "fig-3.11-orders.png", caption: "Рисунок 3.11 – Макет экрана «Заказы» (администратор)" },
  { file: "fig-3.12-mobile-collage.png", caption: "Рисунок 3.12 – Макеты мобильных версий и тёмной темы" },
];

const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<title>6.6. Скриншоты рабочих окон программного средства</title>
<style>
  @page { size: A3 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    width: 420mm; height: 297mm;
    font-family: "Times New Roman", Times, serif;
    color: #111;
    background: #fff;
  }
  .sheet {
    width: 396mm; height: 273mm;
    padding: 4mm 6mm 6mm;
    display: flex; flex-direction: column;
  }
  h1 {
    font-family: "Times New Roman", Times, serif;
    font-size: 16pt;
    font-weight: bold;
    text-align: center;
    margin: 0 0 4mm;
    line-height: 1.25;
  }
  .grid {
    flex: 1;
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    gap: 5mm 6mm;
  }
  .cell {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .frame {
    flex: 1;
    border: 0.4pt solid #333;
    background: #f4f6f5;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    padding: 2mm;
    min-height: 0;
  }
  .frame img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    display: block;
  }
  .cap {
    margin-top: 2mm;
    text-align: center;
    font-family: "Times New Roman", Times, serif;
    font-size: 11pt;
    line-height: 1.2;
  }
</style>
</head>
<body>
  <div class="sheet">
    <h1>6.6. Скриншоты рабочих окон программного средства<br/>(плакат, 1 лист формата А3)</h1>
    <div class="grid">
      ${figures
        .map(
          (f) => `<div class="cell"><div class="frame"><img src="${dataUrl(f.file)}" alt=""></div><div class="cap">${f.caption}</div></div>`,
        )
        .join("")}
    </div>
  </div>
</body>
</html>`;

fs.writeFileSync(outHtml, html, "utf8");

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto("file://" + outHtml.replace(/\\/g, "/"), { waitUntil: "load" });
await page.waitForTimeout(500);
await page.pdf({
  path: outPdf,
  format: "A3",
  landscape: true,
  printBackground: true,
  margin: { top: "10mm", bottom: "10mm", left: "10mm", right: "10mm" },
});
await browser.close();
console.log("wrote", outPdf, fs.statSync(outPdf).size);
