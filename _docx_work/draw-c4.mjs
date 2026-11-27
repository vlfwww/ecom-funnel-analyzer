import fs from "fs";
import { createCanvas } from "@napi-rs/canvas";

const PERSON = "#08427B";
const CONTAINER = "#1168BD";
const COMPONENT = "#85BBF0";
const COMPONENT_TEXT = "#0B3A66";
const EXTERNAL = "#8C8C8C";
const INK = "#333333";
const LINE = "#5C5C5C";
const WHITE = "#FFFFFF";

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrap(ctx, text, maxW) {
  const words = text.split(" ");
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

function box(ctx, x, y, w, h, fill, title, sub, textColor = WHITE) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = fill === COMPONENT ? "#5E97D0" : "#06315C";
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 18px Segoe UI";
  const titleLines = wrap(ctx, title, w - 24);
  ctx.font = "15px Segoe UI";
  const subLines = sub ? wrap(ctx, sub, w - 24) : [];
  const gap = 20;
  const total = titleLines.length * 22 + (subLines.length ? 6 + subLines.length * 18 : 0);
  let ty = y + h / 2 - total / 2 + 11;
  ctx.font = "bold 18px Segoe UI";
  for (const line of titleLines) {
    ctx.fillText(line, x + w / 2, ty);
    ty += 22;
  }
  ctx.font = "15px Segoe UI";
  ty += 4;
  for (const line of subLines) {
    ctx.fillText(line, x + w / 2, ty);
    ty += 18;
  }
}

function cylinder(ctx, x, y, w, h, title, sub) {
  const ry = 16;
  const cx = x + w / 2;
  const top = y + ry;
  const bot = y + h - ry;
  ctx.fillStyle = CONTAINER;
  ctx.strokeStyle = "#06315C";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, bot);
  ctx.ellipse(cx, bot, w / 2, ry, 0, Math.PI, 0, true);
  ctx.lineTo(x + w, top);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, top, w / 2, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!title) return;
  ctx.fillStyle = WHITE;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 17px Segoe UI";
  ctx.fillText(title, cx, y + h / 2 - 6);
  ctx.font = "14px Segoe UI";
  ctx.fillText(sub, cx, y + h / 2 + 16);
}

function dashedBoundary(ctx, x, y, w, h) {
  ctx.save();
  ctx.strokeStyle = PERSON;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 7]);
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.restore();
}

function arrow(ctx, x1, y1, x2, y2) {
  ctx.strokeStyle = LINE;
  ctx.fillStyle = LINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const len = 11;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - len * Math.cos(ang - 0.38), y2 - len * Math.sin(ang - 0.38));
  ctx.lineTo(x2 - len * Math.cos(ang + 0.38), y2 - len * Math.sin(ang + 0.38));
  ctx.closePath();
  ctx.fill();
}

function label(ctx, text, x, y, maxW = 220) {
  ctx.font = "13px Segoe UI";
  const lines = wrap(ctx, text, maxW);
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12;
  const h = lines.length * 16 + 8;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => {
    ctx.fillText(line, x, y - ((lines.length - 1) * 16) / 2 + i * 16);
  });
}

function legend(ctx, x, y, items) {
  let cx = x;
  ctx.textBaseline = "middle";
  ctx.font = "14px Segoe UI";
  for (const item of items) {
    ctx.fillStyle = item.fill;
    if (item.shape === "cyl") {
      cylinder(ctx, cx, y - 10, 28, 26, "", "");
      cx += 36;
    } else {
      roundRect(ctx, cx, y - 8, 22, 16, 3);
      ctx.fill();
      cx += 30;
    }
    ctx.fillStyle = INK;
    ctx.textAlign = "left";
    ctx.fillText(item.text, cx, y);
    cx += ctx.measureText(item.text).width + 22;
  }
}

function newCanvas(w, h) {
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = WHITE;
  ctx.fillRect(0, 0, w, h);
  return { canvas, ctx };
}

function save(canvas, path) {
  fs.writeFileSync(path, canvas.toBuffer("image/png"));
  console.log(path, canvas.width, canvas.height);
}

const outDir = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/c4";
fs.mkdirSync(outDir, { recursive: true });

// --- Context ---
{
  const { canvas, ctx } = newCanvas(1600, 860);
  const persons = [
    [90, 70, "Покупатель", "[Человек] роль client"],
    [610, 70, "Аналитик", "[Человек] роль analyst"],
    [1130, 70, "Администратор", "[Человек] роль admin"],
  ];
  for (const [x, y, t, s] of persons) box(ctx, x, y, 380, 100, PERSON, t, s);
  box(
    ctx,
    360,
    340,
    880,
    150,
    PERSON,
    "Программное средство",
    "[Программная система] оценка воронки оформления заказа"
  );
  box(
    ctx,
    590,
    640,
    420,
    110,
    EXTERNAL,
    "Языковая модель",
    "[Внешняя система] провайдер, по настройке"
  );
  arrow(ctx, 280, 170, 620, 340);
  arrow(ctx, 800, 170, 800, 340);
  arrow(ctx, 1320, 170, 980, 340);
  arrow(ctx, 800, 490, 800, 640);
  label(ctx, "оформляет заказ, порождает события", 430, 250, 240);
  label(ctx, "смотрит сессии, карты и прогноз", 900, 250, 230);
  label(ctx, "учетные записи, товары, заказы", 1180, 260, 220);
  label(ctx, "агрегаты аналитики, HTTPS, необязательно", 1040, 575, 250);
  legend(ctx, 70, 820, [
    { fill: PERSON, text: "человек и система" },
    { fill: EXTERNAL, text: "внешняя система" },
  ]);
  save(canvas, `${outDir}/c4-context.png`);
}

// --- Containers ---
{
  const { canvas, ctx } = newCanvas(1700, 1040);
  dashedBoundary(ctx, 36, 145, 1180, 820);
  box(ctx, 70, 28, 280, 78, PERSON, "Покупатель", "[Человек]");
  box(ctx, 470, 28, 280, 78, PERSON, "Аналитик", "[Человек]");
  box(ctx, 860, 28, 300, 78, PERSON, "Администратор", "[Человек]");

  box(ctx, 70, 200, 330, 100, CONTAINER, "Интернет-магазин", "[Контейнер: React 19]");
  box(ctx, 440, 200, 360, 100, CONTAINER, "Кабинет аналитика", "[Контейнер: React 19]");
  box(ctx, 850, 200, 320, 100, CONTAINER, "JS-трекер", "[Контейнер: JavaScript]");
  box(ctx, 150, 410, 640, 110, CONTAINER, "Серверная часть", "[Контейнер: Node.js 24, Express 5]");
  box(ctx, 850, 405, 320, 120, CONTAINER, "ML-сервис", "[Контейнер: Node.js 22, TensorFlow.js]");
  cylinder(ctx, 70, 680, 280, 150, "PostgreSQL", "PostgreSQL 18");
  box(ctx, 420, 700, 360, 110, CONTAINER, "Сервис помощника", "[Контейнер: Node.js]");
  box(ctx, 1280, 690, 380, 120, EXTERNAL, "Языковая модель", "[Внешняя система]");

  arrow(ctx, 210, 106, 230, 200);
  arrow(ctx, 610, 106, 620, 200);
  arrow(ctx, 1010, 106, 660, 200);
  arrow(ctx, 230, 300, 360, 410);
  arrow(ctx, 620, 300, 500, 410);
  arrow(ctx, 1010, 300, 700, 410);
  arrow(ctx, 790, 465, 850, 465);
  arrow(ctx, 320, 520, 210, 680);
  arrow(ctx, 470, 520, 580, 700);
  arrow(ctx, 780, 755, 1280, 750);

  label(ctx, "HTTPS", 145, 155, 80);
  label(ctx, "HTTPS, JWT", 520, 155, 130);
  label(ctx, "ключ проекта, JSON", 900, 350, 180);
  label(ctx, "SQL", 230, 610, 70);
  label(ctx, "агрегаты", 450, 620, 110);
  label(ctx, "ключ сервиса", 820, 430, 130);
  label(ctx, "если задан ключ", 1040, 780, 160);
  legend(ctx, 40, 1000, [
    { fill: PERSON, text: "человек" },
    { fill: CONTAINER, text: "контейнер" },
    { fill: CONTAINER, text: "база данных", shape: "cyl" },
    { fill: EXTERNAL, text: "внешняя система" },
  ]);
  save(canvas, `${outDir}/c4-container.png`);
}

// --- Components of the server ---
{
  const { canvas, ctx } = newCanvas(1680, 900);
  ctx.fillStyle = PERSON;
  ctx.font = "bold 18px Segoe UI";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Серверная часть   [Контейнер: Node.js 24, Express 5]", 60, 28);
  dashedBoundary(ctx, 40, 50, 1040, 820);
  const comps = [
    [70, 80, "Проверка доступа и схемы", "JWT, ключ проекта, zod, частота"],
    [70, 230, "Модуль авторизации", "регистрация, bcrypt, выдача JWT"],
    [70, 380, "Модуль проектов и магазина", "проекты, каталог, заказы"],
    [70, 530, "Сборщик телеметрии", "прием пакета, запись, очередь"],
    [70, 700, "Сервис тепловых карт", "нормализация координат кликов"],
    [560, 80, "Фоновый обработчик", "признаки и индекс фрустрации"],
    [560, 280, "ScoringClient", "адаптер контракта ML-сервиса"],
    [560, 460, "Размыкатель цепи", "5 сбоев, пауза 30 с, резерв"],
    [560, 680, "Контроллер помощника", "только агрегаты, без сырых событий"],
  ];
  for (const [x, y, t, s] of comps) box(ctx, x, y, 450, 120, COMPONENT, t, s, COMPONENT_TEXT);

  cylinder(ctx, 1180, 70, 420, 150, "PostgreSQL", "[Контейнер]");
  box(ctx, 1180, 300, 420, 120, CONTAINER, "ML-сервис", "[Контейнер: TensorFlow.js]");
  box(ctx, 1180, 520, 420, 120, CONTAINER, "Сервис помощника", "[Контейнер: Node.js]");
  box(ctx, 1180, 730, 420, 110, EXTERNAL, "Языковая модель", "[Внешняя система]");

  arrow(ctx, 1010, 140, 1180, 140);
  arrow(ctx, 1010, 340, 1180, 360);
  arrow(ctx, 1010, 740, 1180, 580);
  arrow(ctx, 1390, 640, 1390, 730);
  arrow(ctx, 785, 200, 785, 280);

  label(ctx, "SQL", 1090, 120, 70);
  label(ctx, "POST /v1/predict", 1090, 310, 160);
  label(ctx, "агрегаты", 1090, 640, 110);
  save(canvas, `${outDir}/c4-component.png`);
}
