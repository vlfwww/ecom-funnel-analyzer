import { chromium } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const html = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/bpmn-poster.html");
const pdf = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/6.11BPMN.pdf");
const shot = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/poster-shots/bpmn-new.png");

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ deviceScaleFactor: 2 });
await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
await page.screenshot({ path: shot, fullPage: true });
await page.pdf({
  path: pdf,
  width: "297mm",
  height: "210mm",
  printBackground: true,
  margin: { top: "0", right: "0", bottom: "0", left: "0" },
});
await browser.close();
console.log("pdf", fs.statSync(pdf).size);
console.log("png", fs.statSync(shot).size);
