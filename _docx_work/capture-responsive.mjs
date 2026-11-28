import { chromium } from "@playwright/test";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import fs from "node:fs";
import path from "node:path";

const ROOT = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer";
const SHOTS = path.join(ROOT, "_docx_work/responsive-shots");
const OUT = path.join(ROOT, "_docx_work/sec3-figs");
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

const BASE = "http://127.0.0.1:5173";
const img = (seed) => `https://picsum.photos/seed/${seed}/640/480`;

const products = [
  { id: 1, title: "Монитор Lumen 27", price: 24990, stock: 6, category: "Мониторы", image_url: img("lumen") },
  { id: 2, title: "Мышь Orbit", price: 2490, stock: 40, category: "Периферия", image_url: img("orbit") },
  { id: 3, title: "Наушники Aura", price: 4590, stock: 25, category: "Аудио", image_url: img("aura") },
  { id: 4, title: "Рюкзак Transit", price: 5690, stock: 19, category: "Аксессуары", image_url: img("transit") },
];

const sessions = [
  ["3f66c80c-1111-4111-8111-111111111111", "2026-10-29T05:40:16", 21, 3, 2, 0.89, 0.85, "critical", "Критическая проблема UX"],
  ["a21b4f90-2222-4222-8222-222222222222", "2026-10-29T06:07:02", 21, 3, 2, 0.89, 0.85, "critical", "Критическая проблема UX"],
  ["68094958-3333-4333-8333-333333333333", "2026-10-31T10:35:29", 21, 3, 2, 0.89, 0.85, "critical", "Критическая проблема UX"],
  ["4cd92e09-4444-4444-8444-444444444444", "2026-10-31T22:35:29", 17, 3, 1, 0.84, 0.8, "critical", "Критическая проблема UX"],
].map(([id, started_at, clicks, rage_clicks, dead_clicks, friction_score, p_abandon, status, status_label]) => ({
  id,
  started_at,
  clicks,
  rage_clicks,
  dead_clicks,
  scroll_depth: 0.7,
  idle_ms: 12000,
  funnel_step: 3,
  friction_score,
  friction_score_100: Math.round(friction_score * 100),
  p_abandon,
  status,
  status_label,
  is_demo: true,
  device_type: "desktop",
  outcome: "abandoned",
}));

const orders = [
  { id: 4, total: 130640, status: "new", created_at: "2026-11-01T21:40:00", customer_name: "client@demo.local", items: [{ title: "Монитор Lumen 27", quantity: 2, unit_price: 24990, image_url: img("lumen") }] },
  { id: 3, total: 7890, status: "cancelled", created_at: "2026-11-01T19:44:00", customer_name: "Petr Ivanov", items: [{ title: "Клавиатура Nest", quantity: 1, unit_price: 7890, image_url: img("nest") }] },
  { id: 2, total: 24990, status: "new", created_at: "2026-11-01T19:44:00", customer_name: "Anna Smirnova", items: [{ title: "Монитор Lumen 27", quantity: 1, unit_price: 24990, image_url: img("lumen") }] },
  { id: 1, total: 10380, status: "confirmed", created_at: "2026-11-01T19:44:00", customer_name: "Ivan Petrov", items: [{ title: "Наушники Aura", quantity: 1, unit_price: 4590, image_url: img("aura") }, { title: "Рюкзак Transit", quantity: 1, unit_price: 5690, image_url: img("transit") }] },
];

function json(data) {
  return { status: 200, contentType: "application/json", body: JSON.stringify(data) };
}

async function fulfill(route) {
  const url = new URL(route.request().url());
  const p = url.pathname;
  if (p === "/api/products") {
    return route.fulfill(json({
      items: products,
      page: 1,
      limit: 4,
      total: products.length,
      categories: ["Аудио", "Аксессуары", "Мониторы", "Периферия"],
    }));
  }
  if (p === "/api/projects") return route.fulfill(json({ projects: [{ id: 1, domain: "localhost", status: "active" }] }));
  if (p === "/api/analytics/summary") {
    return route.fulfill(json({
      kpi: { sessions: 52, avg_friction: 0.41, avg_friction_100: 41, frustrated: 17, avg_p_abandon: 0.57, demo_sessions: 12 },
      dynamics: [
        { day: "2026-10-29", sessions: 14, avg_friction: 0.48 },
        { day: "2026-10-30", sessions: 12, avg_friction: 0.42 },
        { day: "2026-10-31", sessions: 8, avg_friction: 0.55 },
        { day: "2026-11-01", sessions: 11, avg_friction: 0.36 },
        { day: "2026-11-02", sessions: 7, avg_friction: 0.31 },
      ],
      distribution: { normal: 32, problem: 4, critical: 17, fallback: 0 },
      note: "В выборке есть демонстрационные данные",
    }));
  }
  if (/^\/api\/projects\/\d+\/sessions/.test(p)) {
    return route.fulfill(json({ items: sessions, page: 1, limit: 30, total: 52 }));
  }
  if (/^\/api\/sessions\/[^/]+$/.test(p) && !p.endsWith("/events")) {
    const id = decodeURIComponent(p.split("/").pop());
    const row = sessions.find((s) => s.id === id) || sessions[0];
    return route.fulfill(json({
      session: {
        ...row,
        importances: { dead_clicks: 0.34, idle_ratio: 0.22, rage_clicks: 0.16, funnel_step: 0.1 },
        model_version: "1.0.0",
      },
    }));
  }
  if (p.endsWith("/events")) {
    const events = [];
    for (let i = 0; i < 24; i++) {
      events.push({
        type: i % 6 === 0 ? "click" : "mousemove",
        ts: i * 400,
        x: 180 + i * 42,
        y: 220 + Math.sin(i / 3) * 80,
        target: "button",
      });
    }
    return route.fulfill(json({ events }));
  }
  if (/^\/api\/projects\/\d+\/heatmap/.test(p)) {
    const points = [
      [0.22, 0.42, 0.95], [0.28, 0.48, 0.7], [0.62, 0.38, 0.85],
      [0.7, 0.55, 0.6], [0.4, 0.62, 0.75], [0.18, 0.7, 0.5],
    ].map(([x, y, value]) => ({ x, y, value }));
    return route.fulfill(json({
      points,
      empty: false,
      screenshot: "/heatmaps/checkout.png",
      page: { docW: 1440, docH: 900, url: "/checkout" },
    }));
  }
  if (p === "/api/orders") {
    const sales = orders.reduce((s, o) => s + o.total, 0);
    return route.fulfill(json({ orders, sales_total: sales }));
  }
  if (/^\/api\/orders\/\d+$/.test(p)) {
    const id = Number(p.split("/").pop());
    const order = orders.find((o) => o.id === id) || orders[0];
    return route.fulfill(json({
      order,
      items: order.items,
      history: [{ id: 1, status: order.status, changed_at: order.created_at, changed_by_login: "admin@demo.local" }],
    }));
  }
  return route.fulfill(json({}));
}

const people = {
  client: { id: 1, login: "client@demo.local", role: "client", first_name: "Пётр", last_name: "Тестов" },
  analyst: { id: 2, login: "analyst@demo.local", role: "analyst", first_name: "Анна", last_name: "Смирнова" },
  admin: { id: 3, login: "admin@demo.local", role: "admin", first_name: "Иван", last_name: "Петров" },
};

const cart = [
  { id: 1, title: "Монитор Lumen 27", price: 24990, image_url: img("lumen"), quantity: 1 },
  { id: 2, title: "Мышь Orbit", price: 2490, image_url: img("orbit"), quantity: 1 },
];

async function shot(page, name, role, url, width, height, after) {
  await page.addInitScript(({ user, cart }) => {
    localStorage.setItem("efa_token", "demo-token");
    localStorage.setItem("efa_user", JSON.stringify(user));
    localStorage.setItem("efa_theme", "light");
    localStorage.setItem("efa_cart", JSON.stringify(cart));
  }, { user: people[role], cart });
  await page.setViewportSize({ width, height });
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  if (after) await after(page);
  await page.waitForTimeout(700);
  const file = path.join(SHOTS, `${name}-${width}.png`);
  await page.screenshot({ path: file });
  return file;
}

function topFit(ctx, image, x, y, w, h) {
  const scale = w / image.width;
  const dh = image.height * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(image, x, y, w, dh);
  ctx.restore();
}

async function compose(files, outName, aspect) {
  const W = 1800;
  const H = Math.round(W / aspect);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f4f6f3";
  ctx.fillRect(0, 0, W, H);
  const slots = [
    { file: files[0], label: "1440 пикселей", x: 28, y: 24, w: 1040, h: H - 78 },
    { file: files[1], label: "768 пикселей", x: 1090, y: 24, w: 400, h: H - 78 },
    { file: files[2], label: "390 пикселей", x: 1510, y: 24, w: 262, h: H - 78 },
  ];
  for (const slot of slots) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#d5dbd6";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 16);
    ctx.fill();
    ctx.stroke();
    const image = await loadImage(slot.file);
    const pad = 10;
    topFit(ctx, image, slot.x + pad, slot.y + pad, slot.w - pad * 2, slot.h - 36);
    ctx.fillStyle = "#202722";
    ctx.font = "18px Segoe UI";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(slot.label, slot.x + slot.w / 2, slot.y + slot.h - 18);
  }
  const dest = path.join(OUT, outName);
  fs.writeFileSync(dest, canvas.toBuffer("image/png"));
  console.log(outName, W, H);
}

const pages = [
  { name: "catalog", role: "client", url: "/catalog", out: "mock-catalog.png", aspect: 5793475 / 3707823 },
  { name: "checkout", role: "client", url: "/checkout", out: "mock-checkout.png", aspect: 4833738 / 3093592, after: async (page) => {
    const name = page.locator("input").nth(0);
    if (await name.count()) await name.fill("Иван Петров");
    const phone = page.locator("input").nth(1);
    if (await phone.count()) await phone.fill("+375 (29) 123-45-67");
  } },
  { name: "analytics", role: "analyst", url: "/admin-panel", out: "mock-analytics.png", aspect: 5010150 / 3206495 },
  { name: "heatmap", role: "admin", url: "/admin-panel/heatmap/3f66c80c-1111-4111-8111-111111111111?play=1", out: "mock-heatmap.png", aspect: 5717540 / 3573539 },
  { name: "orders", role: "admin", url: "/admin-panel/orders", out: "mock-orders.png", aspect: 5620293 / 3596987 },
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.route("**/api/**", fulfill);
const widths = [1440, 768, 390];
for (const item of pages) {
  const files = [];
  for (const width of widths) {
    const height = width === 1440 ? 900 : width === 768 ? 1024 : 844;
    files.push(await shot(page, item.name, item.role, item.url, width, height, item.after));
  }
  await compose(files, item.out, item.aspect);
}
await browser.close();
