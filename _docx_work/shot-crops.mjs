import { chromium } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";

const html = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/data-poster.html");
const dir = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/poster-shots");
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1700, height: 1200 }, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
const svg = page.locator("#fig");
const box = await svg.boundingBox();
const shots = [
  ["crop-users", 0.0, 0.0, 0.42, 0.32],
  ["crop-mid", 0.0, 0.22, 0.55, 0.4],
  ["crop-bot", 0.0, 0.7, 1, 0.3],
  ["crop-tr", 0.62, 0.0, 0.38, 0.28],
];
for (const [name, x, y, w, h] of shots) {
  await page.screenshot({
    path: path.join(dir, name + ".png"),
    clip: {
      x: box.x + box.width * x,
      y: box.y + box.height * y,
      width: box.width * w,
      height: box.height * h,
    },
  });
}
await browser.close();
console.log("ok", box);
