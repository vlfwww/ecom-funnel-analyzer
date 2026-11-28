import { chromium } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";

const html = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/bpmn-poster.html");
const dir = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/poster-shots");
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ deviceScaleFactor: 2.5 });
await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
await page.locator("#as").screenshot({ path: path.join(dir, "bpmn-as.png") });
await page.locator("#to").screenshot({ path: path.join(dir, "bpmn-to.png") });
await browser.close();
console.log("ok");
