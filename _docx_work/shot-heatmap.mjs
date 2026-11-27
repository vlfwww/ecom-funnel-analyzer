import { chromium } from "@playwright/test";

const out = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/figure-3-13.png";
const loginRes = await fetch("http://127.0.0.1:5000/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ login: "admin@demo.local", password: "Password123!" }),
});
if (!loginRes.ok) throw new Error("login " + loginRes.status);
const data = await loginRes.json();

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});
await page.goto("http://127.0.0.1:5173/auth", { waitUntil: "domcontentloaded" });
await page.evaluate(
  ({ token, user }) => {
    localStorage.setItem("efa_token", token);
    localStorage.setItem("efa_user", JSON.stringify(user));
  },
  data,
);
await page.goto(
  "http://127.0.0.1:5173/admin-panel/heatmap/485a7a62-0ccf-48de-85f5-664b987728d0?play=1",
  { waitUntil: "networkidle" },
);
await page.waitForSelector("canvas.hm-canvas");
await page.waitForTimeout(1500);
await page.screenshot({ path: out, fullPage: false });
console.log("saved", out);
await browser.close();
