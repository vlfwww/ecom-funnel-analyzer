import { chromium } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";

const html = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/data-poster.html");
const png = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/poster-shots/data-new.png");
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1588, height: 1123 }, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
const sheets = page.locator(".sheet");
const n = await sheets.count();
for (let i = 0; i < n; i++) {
  await sheets.nth(i).screenshot({ path: png.replace(".png", "-" + (i + 1) + ".png") });
}
console.log("sheets", n);
await browser.close();
console.log(png);
