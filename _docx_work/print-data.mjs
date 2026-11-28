import { chromium } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const html = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/data-poster.html");
const pdf = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/6.3_Модель_данных.pdf");
const png = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/fig36.png");
const copy = path.resolve("d:/ucheba/4 курс/КП/ГРАФИКА ИТОГ/6.3_Модель_данных.pdf");

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ deviceScaleFactor: 2 });
await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
await page.pdf({
  path: pdf,
  width: "420mm",
  height: "297mm",
  printBackground: true,
  margin: { top: "0", right: "0", bottom: "0", left: "0" },
});
const fig = page.locator("#fig");
await fig.screenshot({ path: png });
await browser.close();
fs.copyFileSync(pdf, copy);
console.log("pdf", fs.statSync(pdf).size);
console.log("png", fs.statSync(png).size);
