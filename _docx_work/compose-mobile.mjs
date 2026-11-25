import { chromium } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screens = path.join(__dirname, "screens");
const out = path.join(screens, "fig-3.12-mobile-collage.png");

const files = [
  { file: "fig-3.12-shop-mobile.png", label: "Магазин, 390 px, светлая тема" },
  { file: "fig-3.12-cabinet-mobile-light.png", label: "Кабинет, 390 px, светлая тема" },
  { file: "fig-3.12-cabinet-mobile-dark.png", label: "Кабинет, 390 px, тёмная тема" },
];

for (const f of files) {
  if (!fs.existsSync(path.join(screens, f.file))) throw new Error("missing " + f.file);
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 980 } });
const imgs = files.map((f) => ({
  ...f,
  src: `data:image/png;base64,${fs.readFileSync(path.join(screens, f.file)).toString("base64")}`,
}));

await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  body{margin:0;background:#e8ece9;font-family:Segoe UI,Arial,sans-serif;color:#202722}
  .wrap{display:flex;gap:28px;justify-content:center;align-items:flex-start;padding:36px 28px}
  .col{width:390px;text-align:center}
  .phone{background:#111;border-radius:28px;padding:10px;box-shadow:0 12px 40px rgba(0,0,0,.18)}
  .phone img{width:370px;height:800px;object-fit:cover;object-position:top;border-radius:20px;display:block;background:#fff}
  .cap{margin-top:14px;font-size:14px;line-height:1.35}
</style></head><body><div class="wrap">
${imgs.map((i) => `<div class="col"><div class="phone"><img src="${i.src}"></div><div class="cap">${i.label}</div></div>`).join("")}
</div></body></html>`);
await page.waitForTimeout(400);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log("wrote", out);
