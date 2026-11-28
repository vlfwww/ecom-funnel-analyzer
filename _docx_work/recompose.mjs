import { createCanvas, loadImage } from "@napi-rs/canvas";
import fs from "node:fs";
import path from "node:path";

const ROOT = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer";
const SHOTS = path.join(ROOT, "_docx_work/responsive-shots");
const OUT = path.join(ROOT, "_docx_work/sec3-figs");

function topFit(ctx, image, x, y, w, h) {
  const scale = w / image.width;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(image, x, y, w, image.height * scale);
  ctx.restore();
}

async function compose(name, outName, aspect) {
  const files = [1440, 768, 390].map((w) => path.join(SHOTS, `${name}-${w}.png`));
  const W = 1800;
  const H = Math.round(W / aspect);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f3f5f2";
  ctx.fillRect(0, 0, W, H);
  const slots = [
    { file: files[0], label: "1440 пикселей", x: 24, w: 1060 },
    { file: files[1], label: "768 пикселей", x: 1104, w: 390 },
    { file: files[2], label: "390 пикселей", x: 1514, w: 262 },
  ];
  const pad = 8;
  const images = await Promise.all(slots.map((slot) => loadImage(slot.file)));
  slots.forEach((slot, i) => {
    const image = images[i];
    const innerW = slot.w - pad * 2;
    const innerH = Math.min(image.height * (innerW / image.width), H - 64);
    const h = innerH + 36;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#c5cdc8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(slot.x, 16, slot.w, h, 14);
    ctx.fill();
    ctx.stroke();
    topFit(ctx, image, slot.x + pad, 16 + pad, innerW, innerH);
    ctx.fillStyle = "#202722";
    ctx.font = "16px Segoe UI";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(slot.label, slot.x + slot.w / 2, 16 + h - 16);
  });
  fs.writeFileSync(path.join(OUT, outName), canvas.toBuffer("image/png"));
  console.log(outName, W, H);
}

await compose("catalog", "mock-catalog.png", 5793475 / 3707823);
await compose("checkout", "mock-checkout.png", 4833738 / 3093592);
await compose("analytics", "mock-analytics.png", 5010150 / 3206495);
await compose("heatmap", "mock-heatmap.png", 5717540 / 3573539);
await compose("orders", "mock-orders.png", 5620293 / 3596987);
