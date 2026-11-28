import { chromium } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";

const outDir = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/poster-shots");
const files = [
  ["example-data", "d:/ucheba/4 курс/КП/примеры/Схема_модели_данных_плакат,_1_лист_формата_А3.pdf"],
  ["user-data", "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/6.3_Модель_данных.pdf"],
];

const browser = await chromium.launch({ headless: true });
for (const [name, file] of files) {
  const page = await browser.newPage({ viewport: { width: 1680, height: 1188 } });
  const url = "file:///" + file.replace(/\\/g, "/");
  await page.goto(url, { waitUntil: "networkidle", timeout: 30000 }).catch((e) => {
    console.log(name, "goto", e.message);
  });
  await page.waitForTimeout(1200);
  const shot = path.join(outDir, name + ".png");
  await page.screenshot({ path: shot, fullPage: true });
  console.log("shot", name, fs.statSync(shot).size);
  await page.close();
}
await browser.close();
