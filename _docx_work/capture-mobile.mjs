import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const root = "D:/ucheba/4 курс/КП/ecom-funnel-analyzer";
const outDir = path.join(root, "_docx_work/mobile-screens");
fs.mkdirSync(outDir, { recursive: true });

const BASE = "http://127.0.0.1:5173";
const API = "http://127.0.0.1:5000";

async function apiLogin(email) {
  const res = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: email, password: "Password123!" }),
  });
  if (!res.ok) throw new Error(`login ${email} ${res.status} ${await res.text()}`);
  return res.json();
}

async function main() {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const client = await apiLogin("client@demo.local");
  const analyst = await apiLogin("analyst@demo.local");
  const mobile = { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2 };

  async function session(data, theme) {
    const ctx = await browser.newContext(mobile);
    await ctx.addInitScript(
      ({ token, user, themeMode }) => {
        localStorage.setItem("efa_token", token);
        localStorage.setItem("efa_user", JSON.stringify(user));
        localStorage.setItem("efa_theme", themeMode);
      },
      { token: data.token, user: data.user, themeMode: theme },
    );
    const page = await ctx.newPage();
    await page.addStyleTag({ content: "::-webkit-scrollbar{width:0;height:0}" });
    return { ctx, page };
  }

  {
    const { ctx, page } = await session(client, "light");
    await page.goto(`${BASE}/catalog`, { waitUntil: "networkidle", timeout: 20000 });
    await page.getByRole("heading", { name: "Каталог" }).waitFor();
    const burger = page.getByRole("button", { name: "Открыть меню" });
    await burger.waitFor();
    const box = await page.locator("header.topnav").boundingBox();
    if (!box || box.height > 80) throw new Error(`header too tall: ${box && box.height}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    if (overflow) throw new Error("catalog page overflows horizontally");
    await page.screenshot({ path: path.join(outDir, "shop.png") });
    await burger.click();
    await page.getByRole("navigation", { name: "Мобильная навигация" }).waitFor();
    await page.screenshot({ path: path.join(outDir, "shop-open.png") });
    await ctx.close();
  }

  async function cabinet(theme, file) {
    const { ctx, page } = await session(analyst, theme);
    await page.goto(`${BASE}/admin-panel`, { waitUntil: "networkidle", timeout: 20000 });
    await page.getByRole("heading", { name: "Аналитика" }).waitFor({ timeout: 12000 });
    await page.getByRole("button", { name: "Открыть меню" }).waitFor();
    const themeAttr = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    if (themeAttr !== theme) throw new Error(`theme ${themeAttr} != ${theme}`);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(outDir, file) });
    await ctx.close();
  }

  await cabinet("light", "cabinet-light.png");
  await cabinet("dark", "cabinet-dark.png");

  const src = (name) => fs.readFileSync(path.join(outDir, name)).toString("base64");
  const html = `<!doctype html><meta charset="utf-8"><style>
    html,body{margin:0;background:#e6ebe7;font-family:"Segoe UI",sans-serif}
    .row{display:flex;gap:36px;justify-content:center;align-items:flex-start;padding:40px 32px 28px}
    figure{margin:0;width:320px}
    .phone{background:#111;border-radius:32px;padding:10px;box-shadow:0 10px 28px rgba(20,28,24,.12)}
    .phone img{display:block;width:300px;height:584px;object-fit:cover;object-position:top center;border-radius:24px;background:#fff}
    figcaption{margin-top:14px;text-align:center;color:#3c4842;font-size:15px}
  </style>
  <div class="row">
    <figure><div class="phone"><img src="data:image/png;base64,${src("shop.png")}"></div><figcaption>Магазин. 390 px, светлая тема</figcaption></figure>
    <figure><div class="phone"><img src="data:image/png;base64,${src("cabinet-light.png")}"></div><figcaption>Кабинет. 390 px, светлая тема</figcaption></figure>
    <figure><div class="phone"><img src="data:image/png;base64,${src("cabinet-dark.png")}"></div><figcaption>Кабинет. 390 px, темная тема</figcaption></figure>
  </div>`;

  const ctx = await browser.newContext({ viewport: { width: 1400, height: 820 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.setContent(html, { waitUntil: "load" });
  const row = page.locator(".row");
  await row.screenshot({ path: path.join(outDir, "figure-3-12.png") });
  await ctx.close();
  await browser.close();
  console.log("saved", path.join(outDir, "figure-3-12.png"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
