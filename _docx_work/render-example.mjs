import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const pdfPath = process.argv[2];
const outPath = process.argv[3];
const pdfjs = path.resolve("d:/ucheba/4 курс/КП/ecom-funnel-analyzer/node_modules/pdfjs-dist");

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/file.pdf") {
    res.writeHead(200, { "Content-Type": "application/pdf" });
    fs.createReadStream(pdfPath).pipe(res);
    return;
  }
  if (url.startsWith("/pdfjs/")) {
    const file = path.join(pdfjs, url.slice("/pdfjs/".length));
    if (!file.startsWith(pdfjs)) {
      res.writeHead(403);
      res.end();
      return;
    }
    const ext = path.extname(file);
    const type = ext === ".mjs" ? "text/javascript" : "application/octet-stream";
    res.writeHead(200, { "Content-Type": type });
    fs.createReadStream(file).pipe(res);
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(`<!DOCTYPE html><html><body style="margin:0;background:#fff">
<canvas id="c"></canvas>
<script type="module">
import * as pdfjs from "/pdfjs/build/pdf.mjs";
pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/build/pdf.worker.mjs";
const doc = await pdfjs.getDocument("/file.pdf").promise;
const page = await doc.getPage(1);
const vp = page.getViewport({ scale: 0.85 });
const canvas = document.getElementById("c");
canvas.width = vp.width;
canvas.height = vp.height;
await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
document.title = "ready " + Math.round(vp.width) + "x" + Math.round(vp.height);
</script></body></html>`);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
await page.waitForFunction(() => document.title.startsWith("ready"), { timeout: 20000 });
await page.locator("canvas").screenshot({ path: outPath });
console.log("wrote", outPath, fs.statSync(outPath).size, await page.title());
await browser.close();
server.close();
