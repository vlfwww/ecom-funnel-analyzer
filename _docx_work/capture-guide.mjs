import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import pg from "../server/node_modules/pg/lib/index.js";

const OUT = path.resolve("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/guide-screens");
const PUBLIC = path.resolve("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/client/public/guide");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(PUBLIC, { recursive: true });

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

async function shot(page, name, opts = {}) {
  const file = path.join(OUT, name);
  await page.waitForTimeout(opts.pause ?? 700);
  await page.screenshot({ path: file, fullPage: Boolean(opts.fullPage) });
  console.log("saved", name, fs.statSync(file).size);
  return file;
}

async function main() {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

  // --- login modal ---
  {
    const ctx = await browser.newContext(desktop);
    const page = await ctx.newPage();
    await page.goto(`${BASE}/auth`, { waitUntil: "networkidle", timeout: 20000 });
    await page.getByRole("heading", { name: "Вход" }).waitFor({ timeout: 10000 });
    await shot(page, "01-login.png");
    await ctx.close();
  }

  const client = await apiLogin("client@demo.local");
  const products = await (await fetch(`${API}/api/products?page=1&limit=4`)).json();
  const cart = (products.items || []).slice(0, 2).map((p) => ({
    id: p.id,
    title: p.title,
    price: Number(p.price),
    image_url: p.image_url,
    quantity: 1,
  }));

  async function authed(emailData, extra) {
    const ctx = await browser.newContext(desktop);
    const page = await ctx.newPage();
    await page.addInitScript(
      ({ token, user, cartItems }) => {
        localStorage.setItem("efa_token", token);
        localStorage.setItem("efa_user", JSON.stringify(user));
        if (cartItems) localStorage.setItem("efa_cart", JSON.stringify(cartItems));
      },
      { token: emailData.token, user: emailData.user, cartItems: extra?.cart || null },
    );
    return { ctx, page };
  }

  // --- buyer flow ---
  {
    const { ctx, page } = await authed(client, { cart });
    await page.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 20000 });
    await page.getByRole("heading").first().waitFor({ timeout: 10000 });
    await shot(page, "02-home.png");

    await page.goto(`${BASE}/catalog`, { waitUntil: "networkidle", timeout: 20000 });
    await page.getByRole("heading", { name: "Каталог" }).waitFor();
    await shot(page, "03-catalog.png");

    const card = page.locator("a.product-card-link").first();
    if (await card.count()) {
      await card.click();
      await page.waitForTimeout(800);
      await shot(page, "04-product.png");
    } else {
      console.log("no product card");
    }

    await page.goto(`${BASE}/cart`, { waitUntil: "networkidle", timeout: 20000 });
    await page.waitForTimeout(600);
    await shot(page, "05-cart.png");

    await page.goto(`${BASE}/checkout`, { waitUntil: "networkidle", timeout: 20000 });
    await page.waitForTimeout(800);
    const checkoutFile = path.join(PUBLIC, "checkout.png");
    await page.screenshot({ path: checkoutFile, fullPage: true });
    fs.copyFileSync(checkoutFile, path.join(OUT, "06-checkout.png"));
    console.log("checkout full", fs.statSync(checkoutFile).size);
    // also a viewport shot for the guide if full page is huge
    await page.screenshot({ path: path.join(OUT, "06-checkout-view.png") });

    await page.goto(`${BASE}/orders`, { waitUntil: "networkidle", timeout: 20000 });
    await page.waitForTimeout(800);
    await shot(page, "07-orders.png");
    await ctx.close();
  }

  // point heatmap at the real checkout snapshot
  const pool = new pg.Pool({
    host: "127.0.0.1",
    port: 5432,
    database: "efa",
    user: "postgres",
    password: "postgres",
  });
  await pool.query(
    `UPDATE heatmaps SET screenshot_path = $1 WHERE page_url = '/checkout'`,
    ["/guide/checkout.png"],
  );
  console.log("heatmap screenshot updated");

  const analyst = await apiLogin("analyst@demo.local");
  {
    const { ctx, page } = await authed(analyst);
    await page.goto(`${BASE}/admin-panel`, { waitUntil: "networkidle", timeout: 20000 });
    await page.getByRole("heading", { name: /Аналитика|Сессии/ }).first().waitFor({ timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(1200);
    await shot(page, "08-analytics.png");

    const row = page.locator("table tbody tr").first();
    if (await row.count()) {
      await row.click();
      await page.waitForTimeout(700);
      await shot(page, "09-session.png");
    }

    await page.goto(
      `${BASE}/admin-panel/heatmap/485a7a62-0ccf-48de-85f5-664b987728d0?play=1`,
      { waitUntil: "networkidle", timeout: 20000 },
    );
    await page.waitForTimeout(1800);
    const chip = page.getByRole("tab", { name: "/checkout" });
    if (await chip.count()) await chip.click();
    await page.waitForTimeout(1500);
    await page.addStyleTag({
      content: ".hm-events{max-height:210px;overflow:hidden}",
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, "10-heatmap-player.png"), fullPage: true });
    console.log("heatmap", fs.statSync(path.join(OUT, "10-heatmap-player.png")).size);
    await ctx.close();
  }

  {
    const { ctx, page } = await authed(analyst);
    await page.goto(`${BASE}/admin-panel/assistant`, { waitUntil: "networkidle", timeout: 20000 });
    await page.waitForTimeout(900);
    await shot(page, "11-assistant.png");
    await ctx.close();
  }

  const admin = await apiLogin("admin@demo.local");
  {
    const { ctx, page } = await authed(admin);
    await page.goto(`${BASE}/admin-panel/orders`, { waitUntil: "networkidle", timeout: 20000 });
    await page.waitForTimeout(900);
    const row = page.locator("table tbody tr").first();
    if (await row.count()) await row.click();
    await page.waitForTimeout(500);
    await shot(page, "12-admin-orders.png");

    await page.goto(`${BASE}/admin-panel/products`, { waitUntil: "networkidle", timeout: 20000 });
    await page.waitForTimeout(800);
    await shot(page, "13-products.png");

    await page.goto(`${BASE}/admin-panel/users`, { waitUntil: "networkidle", timeout: 20000 });
    await page.waitForTimeout(800);
    await shot(page, "14-users.png");
    await ctx.close();
  }

  await pool.end();
  await browser.close();
  console.log("done");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
