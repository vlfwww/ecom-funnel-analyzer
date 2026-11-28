import { chromium } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";

const outDir = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/poster-shots");
fs.mkdirSync(outDir, { recursive: true });

const files = [
  ["user", "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/6.2_Архитектура.pdf"],
  ["example", "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/ГРАФИКА ПРИМЕРЫ/Архитектура_программного_средства_плакат,_1_лист_формата_А3.pdf"],
  ["data", "d:/ucheba/4 курс/КП/docs/2/6.3_Модель_данных.pdf"],
  ["logic", "d:/ucheba/4 курс/КП/docs/2/6.4_Бизнес-логика.pdf"],
];

const browser = await chromium.launch({ headless: true });

for (const [name, file] of files) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1130 } });
  const url = "file:///" + file.replace(/\\/g, "/");
  await page.goto(url, { waitUntil: "networkidle", timeout: 30000 }).catch((e) => {
    console.log(name, "goto", e.message);
  });
  await page.waitForTimeout(1500);
  const shot = path.join(outDir, name + ".png");
  await page.screenshot({ path: shot, fullPage: true });
  console.log("shot", name, fs.statSync(shot).size);
  await page.close();
}

await browser.close();
