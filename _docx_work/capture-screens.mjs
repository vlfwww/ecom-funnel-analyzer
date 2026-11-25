import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "screens");
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.E2E_BASE_URL || "http://127.0.0.1:5173";
const API = process.env.E2E_API_URL || "http://127.0.0.1:5000";

async function apiLogin(email, password = "Password123!") {
  const res = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: email, password }),
  });
  if (!res.ok) throw new Error(`login failed ${email}: ${res.status}`);
  return res.json();
}

async function seedAuth(page, email) {
  const data = await apiLogin(email);
  await page.addInitScript(
    ({ token, user }) => {
      localStorage.setItem("efa_token", token);
      localStorage.setItem("efa_user", JSON.stringify(user));
    },
    { token: data.token, user: data.user },
  );
}

async function seedCart(page) {
  const res = await fetch(`${API}/api/products?page=1&limit=2`);
  const data = await res.json();
  const items = (data.items || []).slice(0, 2).map((p) => ({
    id: p.id,
    title: p.title,
    price: Number(p.price),
    image_url: p.image_url,
    quantity: 1,
  }));
  await page.addInitScript((cart) => {
    localStorage.setItem("efa_cart", JSON.stringify(cart));
  }, items);
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.waitForTimeout(900);
  await page.screenshot({ path: file, fullPage: false });
  console.log("saved", name, fs.statSync(file).size);
}

async function main() {
  const browser = await chromium.launch({ headless: true });

  // --- desktop client: catalog + checkout ---
  {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    await seedAuth(page, "client@demo.local");
    await seedCart(page);
    await page.goto(`${BASE}/catalog`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    await shot(page, "fig-3.7-catalog.png");

    await page.goto(`${BASE}/checkout`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    // Prefer delivery step if available
    const nameInput = page.locator('input').filter({ hasNot: page.locator('[type=hidden]') }).first();
    if (await nameInput.count()) {
      await nameInput.fill("Иван Петров").catch(() => {});
    }
    const next = page.getByRole("button", { name: /Далее/i });
    if (await next.count()) {
      await next.first().click().catch(() => {});
      await page.waitForTimeout(500);
    }
    await shot(page, "fig-3.8-checkout.png");
    await ctx.close();
  }

  // --- analytics + heatmap ---
  {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    await seedAuth(page, "analyst@demo.local");
    await page.goto(`${BASE}/admin-panel`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    await shot(page, "fig-3.9-analytics.png");

    let sessionPath = `${BASE}/admin-panel/heatmap`;
    const firstRow = page.locator("table tbody tr").first();
    if (await firstRow.count()) {
      const idText = (await firstRow.locator("td").first().innerText().catch(() => "")).trim();
      const m = idText.match(/[0-9a-f]{8}-[0-9a-f-]{27}|[0-9a-f-]{36}/i);
      if (m) sessionPath = `${BASE}/admin-panel/heatmap/${m[0]}?play=1`;
      else {
        await firstRow.click().catch(() => {});
        await page.waitForTimeout(400);
        const link = page.getByRole("link", { name: /Тепловая карта/i });
        if (await link.count()) {
          await link.first().click().catch(() => {});
          await page.waitForTimeout(1000);
        }
      }
    }
    if (!page.url().includes("heatmap")) {
      await page.goto(sessionPath, { waitUntil: "networkidle" });
    }
    await page.waitForTimeout(1500);
    await shot(page, "fig-3.10-heatmap.png");
    await ctx.close();
  }

  // --- admin orders ---
  {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    await seedAuth(page, "admin@demo.local");
    await page.goto(`${BASE}/admin-panel/orders`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    const row = page.locator("table tbody tr").first();
    if (await row.count()) await row.click().catch(() => {});
    await page.waitForTimeout(700);
    await shot(page, "fig-3.11-orders.png");
    await ctx.close();
  }

  // --- mobile collage sources ---
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    });
    const page = await ctx.newPage();
    await seedAuth(page, "client@demo.local");
    await page.goto(`${BASE}/catalog`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    await shot(page, "fig-3.12-shop-mobile.png");
    await ctx.close();
  }

  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    });
    const page = await ctx.newPage();
    await seedAuth(page, "analyst@demo.local");
    await page.addInitScript(() => {
      localStorage.setItem("efa_theme", "light");
      document.documentElement.setAttribute("data-theme", "light");
    });
    await page.goto(`${BASE}/admin-panel`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await shot(page, "fig-3.12-cabinet-mobile-light.png");

    await page.evaluate(() => {
      localStorage.setItem("efa_theme", "dark");
      document.documentElement.setAttribute("data-theme", "dark");
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await shot(page, "fig-3.12-cabinet-mobile-dark.png");
    await ctx.close();
  }

  await browser.close();
  console.log("done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
