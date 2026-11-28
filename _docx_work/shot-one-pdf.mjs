import { chromium } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";

const file = process.argv[2];
const out = process.argv[3];
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 20000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: out, fullPage: true });
console.log("shot", out);
await browser.close();
