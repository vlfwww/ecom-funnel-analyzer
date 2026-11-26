import { chromium } from "@playwright/test";
import fs from "node:fs";

const dir = "_docx_work/guide-screens";
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".png"))) {
  const b = fs.readFileSync(`${dir}/${f}`);
  console.log(f, b.readUInt32BE(16), b.readUInt32BE(20), b.length);
}

const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const login = await fetch("http://127.0.0.1:5000/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ login: "admin@demo.local", password: "Password123!" }),
});
const data = await login.json();
await page.addInitScript(
  ({ token, user }) => {
    localStorage.setItem("efa_token", token);
    localStorage.setItem("efa_user", JSON.stringify(user));
  },
  { token: data.token, user: data.user },
);
await page.goto("http://127.0.0.1:5173/admin-panel/users", { waitUntil: "networkidle", timeout: 20000 });
await page.locator("input").first().fill("demo.local");
await page.waitForTimeout(700);
await page.screenshot({ path: `${dir}/14-users-demo.png` });
const text = await page.locator("body").innerText();
console.log(text.includes("mail.ru") ? "STILL HAS MAIL" : "clean");
await browser.close();
