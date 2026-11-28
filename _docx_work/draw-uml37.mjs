import fs from "fs";
import { createCanvas } from "@napi-rs/canvas";

const OUT = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/sec3-figs";
fs.mkdirSync(OUT, { recursive: true });

const INK = "#111111";
const FONT = "Times New Roman";

function canvasOf(w, h) {
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "miter";
  ctx.lineCap = "butt";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  return { canvas, ctx };
}

function save(canvas, name) {
  const path = `${OUT}/${name}`;
  fs.writeFileSync(path, canvas.toBuffer("image/png"));
  console.log(name, canvas.width, canvas.height);
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(" ");
  const lines = [];
  let cur = "";
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawLines(ctx, lines, cx, cy, size, align) {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align || "center";
  ctx.textBaseline = "middle";
  const lh = size + 6;
  const top = cy - ((lines.length - 1) * lh) / 2;
  lines.forEach((line, i) => ctx.fillText(line, cx, top + i * lh));
  ctx.textAlign = "center";
}

function roundPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function arrowHead(ctx, x, y, ang, open) {
  const len = 13;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - len * Math.cos(ang - 0.38), y - len * Math.sin(ang - 0.38));
  ctx.lineTo(x - len * Math.cos(ang + 0.38), y - len * Math.sin(ang + 0.38));
  ctx.closePath();
  if (open) ctx.stroke();
  else ctx.fill();
}

function poly(ctx, pts, { openHead = false, dash = false } = {}) {
  ctx.save();
  ctx.setLineDash(dash ? [9, 7] : []);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  ctx.setLineDash([]);
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  arrowHead(ctx, b[0], b[1], Math.atan2(b[1] - a[1], b[0] - a[0]), openHead);
  ctx.restore();
}

function action(ctx, cx, cy, w, h, text, size = 26) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.fillStyle = "#ffffff";
  roundPath(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `${size}px ${FONT}`;
  drawLines(ctx, wrap(ctx, text, w - 28), cx, cy, size);
  return { left: x, right: x + w, top: y, bottom: y + h, cx, cy };
}

function diamond(ctx, cx, cy, w, h, text) {
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `24px ${FONT}`;
  drawLines(ctx, wrap(ctx, text, w * 0.46), cx, cy, 24);
  return { left: cx - w / 2, right: cx + w / 2, top: cy - h / 2, bottom: cy + h / 2, cx, cy };
}

function initial(ctx, cx, cy) {
  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
}

function finalNode(ctx, cx, cy) {
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
}

function label(ctx, text, x, y, size = 24) {
  ctx.fillStyle = INK;
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(text, x, y);
}

function drawActivity() {
  const W = 1480;
  const H = 1280;
  const { canvas, ctx } = canvasOf(W, H);
  const x0 = 18;
  const y0 = 14;
  const x1 = 1462;
  const y1 = 1264;
  const split1 = 500;
  const split2 = 980;
  const c1 = (x0 + split1) / 2;
  const c2 = (split1 + split2) / 2;
  const c3 = (split2 + x1) / 2;

  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.beginPath();
  ctx.moveTo(x0, 78);
  ctx.lineTo(x1, 78);
  ctx.moveTo(split1, y0);
  ctx.lineTo(split1, y1);
  ctx.moveTo(split2, y0);
  ctx.lineTo(split2, y1);
  ctx.stroke();

  ctx.font = `bold 28px ${FONT}`;
  ctx.fillStyle = INK;
  ctx.fillText("Клиент", c1, 46);
  ctx.fillText("Программное средство", c2, 46);
  ctx.fillText("База данных", c3, 46);

  const bw = 320;
  const box = (cx, cy, w, h) => ({
    left: cx - w / 2,
    right: cx + w / 2,
    top: cy - h / 2,
    bottom: cy + h / 2,
    cx,
    cy,
  });
  const A = box(c1, 188, 280, 62);
  const B = box(c1, 300, bw, 68);
  const C = box(c2, 300, bw, 76);
  const D = box(c3, 300, 280, 64);
  const E = box(c3, 430, 280, 64);
  const F = box(c2, 430, bw, 72);
  const G = box(c1, 430, bw, 72);
  const Hb = box(c1, 560, bw, 68);
  const I = box(c1, 688, bw, 70);
  const J = box(c2, 688, bw, 70);
  const K = box(c2, 860, 300, 140);
  const L = box(c3, 860, 300, 76);
  const M = box(c2, 1048, bw, 72);

  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  poly(ctx, [[c1, 128], [c1, A.top]]);
  poly(ctx, [[c1, A.bottom], [c1, B.top]]);
  poly(ctx, [[B.right, B.cy], [C.left, C.cy]]);
  poly(ctx, [[C.right, C.cy], [D.left, D.cy]]);
  poly(ctx, [[c3, D.bottom], [c3, E.top]]);
  poly(ctx, [[E.left, E.cy], [F.right, F.cy]]);
  poly(ctx, [[F.left, F.cy], [G.right, G.cy]]);
  poly(ctx, [[c1, G.bottom], [c1, Hb.top]]);
  poly(ctx, [[c1, Hb.bottom], [c1, I.top]]);
  poly(ctx, [[I.right, I.cy], [J.left, J.cy]]);
  poly(ctx, [[c2, J.bottom], [c2, K.top]]);
  poly(ctx, [[K.right, K.cy], [L.left, L.cy]]);
  poly(ctx, [[c2, K.bottom], [c2, M.top]]);
  poly(ctx, [[c2, M.bottom], [c2, 1170]]);
  poly(ctx, [[c3, L.bottom], [c3, 1188], [c2 + 18, 1188]]);
  label(ctx, "Да", (K.right + L.left) / 2, K.cy - 22);
  label(ctx, "Нет", c2 - 36, (K.bottom + M.top) / 2);

  initial(ctx, c1, 112);
  action(ctx, c1, 188, 280, 62, "Запуск витрины");
  action(ctx, c1, 300, bw, 68, "Вход в учетную запись");
  action(ctx, c2, 300, bw, 76, "Проверка корректности данных");
  action(ctx, c3, 300, 280, 64, "Проверка данных");
  action(ctx, c3, 430, 280, 64, "Данные корректны");
  action(ctx, c2, 430, bw, 72, "Доступ к витрине разрешен");
  action(ctx, c1, 430, bw, 72, "Переход к оформлению заказа");
  action(ctx, c1, 560, bw, 68, "Проверка состава корзины");
  action(ctx, c1, 688, bw, 70, "Нажатие кнопки «Оформить»");
  action(ctx, c2, 688, bw, 70, "Проверка наличия товара");
  diamond(ctx, c2, 860, 300, 140, "Товар есть на складе?");
  action(ctx, c3, 860, 300, 76, "Сохранение заказа в БД");
  action(ctx, c2, 1048, bw, 72, "Сообщение о нехватке товара");
  finalNode(ctx, c2, 1188);

  save(canvas, "uml-activity-order.png");
}

function actorBox(ctx, cx, y, w, h, text) {
  const x = cx - w / 2;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = INK;
  ctx.font = `26px ${FONT}`;
  drawLines(ctx, wrap(ctx, text, w - 16), cx, y + h / 2, 26);
}

function renderSequence(name, actors, rows, groups) {
  const W = 1680;
  const top = 36;
  const boxH = 64;
  const boxW = 230;
  const margin = 90;
  const n = actors.length;
  const span = W - margin * 2;
  const xs = actors.map((_, i) => margin + (span * i) / (n - 1));
  const lastY = rows[rows.length - 1].y;
  const H = lastY + 78;
  const { canvas, ctx } = canvasOf(W, H);

  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  for (const x of xs) {
    ctx.save();
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(x, top + boxH);
    ctx.lineTo(x, H - 28);
    ctx.stroke();
    ctx.restore();
  }

  for (const g of groups) {
    const inside = rows.filter((r) => r.y >= g.y1 && r.y <= g.y2);
    const involved = new Set();
    for (const r of inside) {
      involved.add(r.from);
      if (r.to != null) involved.add(r.to);
    }
    const ix = [...involved].map((i) => xs[i]);
    const padL = g.wideRight ? 40 : 70;
    const padR = g.wideRight ? 420 : 78;
    const left = Math.min(...ix) - padL;
    const right = Math.max(...ix) + padR;
    const y = g.y1 - (g.wideRight ? 54 : 36);
    const h = g.y2 + (g.selfTail || 44) - y;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(left, y, right - left, h);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(left, y, right - left, h);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(left, y, 78, 32);
    ctx.strokeRect(left, y, 78, 32);
    ctx.fillStyle = INK;
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(g.op, left + 39, y + 16);
    if (g.guard) {
      ctx.font = `22px ${FONT}`;
      ctx.textAlign = "left";
      ctx.fillText(g.guard, left + 90, y + 16);
      ctx.textAlign = "center";
    }
    if (g.divider) {
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(left, g.divider);
      ctx.lineTo(right, g.divider);
      ctx.stroke();
      ctx.restore();
      if (g.guard2) {
        ctx.font = `22px ${FONT}`;
        ctx.textAlign = "left";
        ctx.fillStyle = INK;
        ctx.fillText(g.guard2, left + 12, g.divider + 18);
        ctx.textAlign = "center";
      }
    }
  }

  for (const x of xs) {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(x, top + boxH);
    ctx.lineTo(x, H - 28);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  for (const row of rows) {
    const x1 = xs[row.from];
    const x2 = row.to == null ? x1 : xs[row.to];
    const y = row.y;
    if (row.kind === "self") {
      const loopW = 78;
      const loopH = 50;
      poly(ctx, [
        [x1, y],
        [x1 + loopW, y],
        [x1 + loopW, y + loopH],
        [x1 + 4, y + loopH],
      ]);
      ctx.font = `22px ${FONT}`;
      ctx.textAlign = "left";
      ctx.fillStyle = INK;
      const lines = wrap(ctx, row.text, 300);
      drawLines(ctx, lines, x1 + loopW + 16, y + loopH / 2, 22, "left");
      ctx.textAlign = "center";
      continue;
    }
    const dir = x2 > x1 ? 1 : -1;
    const end = x2 - dir * 2;
    const dash = row.kind === "return";
    poly(ctx, [[x1, y], [end, y]], { openHead: dash, dash });
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    const mid = (x1 + x2) / 2;
    const lines = wrap(ctx, row.text, Math.abs(x2 - x1) - 24);
    drawLines(ctx, lines, mid, y - 16 - (lines.length - 1) * 8, 22);
  }

  actors.forEach((name, i) => actorBox(ctx, xs[i], top, boxW, boxH, name));
  save(canvas, name);
  return { W, H };
}

function drawSequences() {
  const y0 = 160;
  const step = 62;
  const orderRows = [
    { kind: "call", from: 0, to: 1, text: "Нажать «Оформить»" },
    { kind: "call", from: 1, to: 2, text: "Запрос создания заказа" },
    { kind: "call", from: 2, to: 3, text: "Начать транзакцию" },
    { kind: "call", from: 2, to: 3, text: "Проверить остаток" },
    { kind: "return", from: 3, to: 2, text: "Остаток и цена" },
    { kind: "call", from: 2, to: 3, text: "Списать остаток и записать заказ" },
    { kind: "return", from: 3, to: 2, text: "Транзакция зафиксирована" },
    { kind: "return", from: 2, to: 1, text: "Заказ создан" },
    { kind: "return", from: 1, to: 0, text: "Экран подтверждения" },
    { kind: "call", from: 2, to: 3, text: "Откат транзакции" },
    { kind: "return", from: 2, to: 1, text: "Нехватка товара" },
    { kind: "return", from: 1, to: 0, text: "Сообщение о позиции" },
  ].map((row, i) => ({ ...row, y: y0 + i * step }));

  renderSequence(
    "uml-seq-order.png",
    ["Покупатель", "Витрина", "Сервер", "База данных"],
    orderRows,
    [
      {
        op: "alt",
        guard: "[остаток достаточен]",
        guard2: "[остатка нет]",
        y1: orderRows[5].y,
        y2: orderRows[11].y,
        divider: (orderRows[8].y + orderRows[9].y) / 2,
      },
    ],
  );

  const tel = [
    { kind: "call", from: 0, to: 1, text: "Клик (x, y, t)" },
    { kind: "self", from: 1, text: "Окно 400 мс и радиус 50 пикселей" },
    { kind: "self", from: 1, text: "Яростный клик, очистить окно" },
    { kind: "self", from: 1, text: "Поместить событие в буфер" },
    { kind: "call", from: 1, to: 2, text: "Пакет телеметрии, номер seq" },
    { kind: "call", from: 2, to: 3, text: "Сохранить пакет" },
    { kind: "call", from: 2, to: 3, text: "Поставить задание скоринга" },
    { kind: "return", from: 3, to: 2, text: "Пакет записан" },
    { kind: "return", from: 2, to: 1, text: "Подтверждение приема" },
    { kind: "self", from: 1, text: "Повторить пакет с тем же seq" },
  ].map((row, i) => ({ ...row, y: y0 + i * (row.kind === "self" ? 74 : 64) }));

  let y = y0;
  for (const row of tel) {
    row.y = y;
    y += row.kind === "self" ? 108 : 66;
  }

  renderSequence(
    "uml-seq-telemetry.png",
    ["Покупатель", "Трекер", "Сервер", "База данных"],
    tel,
    [
      {
        op: "opt",
        guard: "[не меньше трёх кликов]",
        y1: tel[2].y,
        y2: tel[2].y,
        wideRight: true,
        selfTail: 62,
      },
      {
        op: "opt",
        guard: "[сеть недоступна]",
        y1: tel[9].y,
        y2: tel[9].y,
        wideRight: true,
        selfTail: 62,
      },
    ],
  );
}

drawActivity();
drawSequences();
