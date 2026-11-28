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
  ctx.lineWidth = 1.6;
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

function drawLines(ctx, lines, cx, cy, size) {
  ctx.font = `${size}px ${FONT}`;
  const lh = size + 3;
  const top = cy - ((lines.length - 1) * lh) / 2;
  lines.forEach((line, i) => ctx.fillText(line, cx, top + i * lh));
}

function arrow(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const len = 9;
  ctx.beginPath();
  ctx.moveTo(b[0], b[1]);
  ctx.lineTo(b[0] - len * Math.cos(ang - 0.42), b[1] - len * Math.sin(ang - 0.42));
  ctx.lineTo(b[0] - len * Math.cos(ang + 0.42), b[1] - len * Math.sin(ang + 0.42));
  ctx.closePath();
  ctx.fill();
}

function label(ctx, text, x, y) {
  ctx.font = `15px ${FONT}`;
  ctx.fillText(text, x, y);
}

function terminator(ctx, cx, cy, w, h, text) {
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 + r, cy - h / 2);
  ctx.lineTo(cx + w / 2 - r, cy - h / 2);
  ctx.arc(cx + w / 2 - r, cy, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(cx - w / 2 + r, cy + h / 2);
  ctx.arc(cx - w / 2 + r, cy, r, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.stroke();
  ctx.font = `16px ${FONT}`;
  ctx.fillText(text, cx, cy);
}

function process(ctx, x, y, w, h, text, size = 15) {
  ctx.strokeRect(x, y, w, h);
  ctx.font = `${size}px ${FONT}`;
  drawLines(ctx, wrap(ctx, text, w - 16), x + w / 2, y + h / 2, size);
}

function io(ctx, x, y, w, h, text) {
  const skew = 16;
  ctx.beginPath();
  ctx.moveTo(x + skew, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - skew, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.stroke();
  ctx.font = "15px Times New Roman";
  drawLines(ctx, wrap(ctx, text, w - 36), x + w / 2, y + h / 2, 15);
}

function decision(ctx, cx, cy, w, h, text) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
  ctx.stroke();
  ctx.font = "15px Times New Roman";
  drawLines(ctx, wrap(ctx, text, w * 0.52), cx, cy, 15);
}

function connector(ctx, cx, cy, n) {
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(String(n), cx, cy + 1);
  ctx.font = `15px ${FONT}`;
}

function drawRage() {
  const W = 1024;
  const H = Math.round(W / (3536160 / 4963408));
  const { canvas, ctx } = canvasOf(W, H);
  const cx = 360;
  const bw = 300;

  terminator(ctx, cx, 48, 150, 40, "Начало");
  arrow(ctx, [[cx, 68], [cx, 96]]);
  io(ctx, cx - bw / 2, 96, bw, 58, "Ввод клика (x, y, t)");
  arrow(ctx, [[cx, 154], [cx, 178]]);
  process(ctx, cx - bw / 2, 178, bw, 52, "Добавить клик в окно W");
  arrow(ctx, [[cx, 230], [cx, 254]]);
  process(ctx, cx - bw / 2, 254, bw, 64, "Оставить в W клики не старше 400 мс");
  arrow(ctx, [[cx, 318], [cx, 360]]);
  decision(ctx, cx, 430, 340, 140, "В окне не меньше трех кликов?");
  label(ctx, "Да", cx + 16, 508);
  arrow(ctx, [[cx, 500], [cx, 540]]);
  decision(ctx, cx, 620, 380, 160, "Каждый клик не дальше 50 пикселей от первого?");
  label(ctx, "Да", cx + 18, 708);
  arrow(ctx, [[cx, 700], [cx, 734]]);
  process(ctx, cx - bw / 2, 734, bw, 58, "Записать событие яростного клика");
  arrow(ctx, [[cx, 792], [cx, 816]]);
  process(ctx, cx - bw / 2, 816, bw, 52, "Очистить окно W");
  arrow(ctx, [[cx, 868], [cx, 908]]);
  connector(ctx, cx, 922, 1);
  arrow(ctx, [[cx, 936], [cx, 978]]);
  terminator(ctx, cx, 1004, 150, 40, "Конец");

  const d1r = cx + 170;
  label(ctx, "Нет", d1r + 28, 418);
  arrow(ctx, [[d1r, 430], [860, 430]]);
  connector(ctx, 878, 430, 1);

  const d2r = cx + 190;
  label(ctx, "Нет", d2r + 28, 608);
  arrow(ctx, [[d2r, 620], [860, 620]]);
  connector(ctx, 878, 620, 1);

  ctx.font = `14px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("1 — переход к завершению", 700, 1320);
  save(canvas, "algo-rage.png");
}

function drawScore() {
  const W = 1100;
  const H = Math.round(W / (3858992 / 5029361));
  const { canvas, ctx } = canvasOf(W, H);
  const lx = 250;
  const bw = 250;

  terminator(ctx, lx, 36, 130, 34, "Начало");
  arrow(ctx, [[lx, 53], [lx, 70]]);
  io(ctx, lx - bw / 2, 70, bw, 52, "Выбрать задание из очереди");
  arrow(ctx, [[lx, 122], [lx, 142]]);
  decision(ctx, lx, 196, 230, 108, "Задание найдено?");
  label(ctx, "Да", lx + 14, 256);
  arrow(ctx, [[lx, 250], [lx, 272]]);
  process(ctx, lx - bw / 2, 272, bw, 46, "Пометить: в обработке");
  arrow(ctx, [[lx, 318], [lx, 336]]);
  process(ctx, lx - bw / 2, 336, bw, 50, "Собрать признаки сессии и сохранить их");
  arrow(ctx, [[lx, 386], [lx, 404]]);
  process(ctx, lx - bw / 2, 404, bw, 46, "Рассчитать индекс затруднений");
  arrow(ctx, [[lx, 450], [lx, 472]]);
  decision(ctx, lx, 528, 250, 112, "Размыкатель замкнут?");
  label(ctx, "Да", lx + 14, 590);
  arrow(ctx, [[lx, 584], [lx, 606]]);
  process(ctx, lx - bw / 2, 606, bw, 46, "Вызвать модель, таймаут 2 с");
  arrow(ctx, [[lx, 652], [lx, 674]]);
  decision(ctx, lx, 728, 230, 108, "Ответ получен?");
  label(ctx, "Да", lx + 14, 788);
  arrow(ctx, [[lx, 782], [lx, 804]]);
  decision(ctx, lx, 868, 280, 128, "Отказ выше 0,75 или индекс не ниже 0,70?");
  label(ctx, "Да", lx - 118, 868);
  label(ctx, "Нет", lx + 18, 940);
  arrow(ctx, [[lx - 140, 868], [lx - 168, 868], [lx - 168, 1004], [lx - 20, 1004]]);
  process(ctx, 70, 980, 150, 48, "Статус: критическая");
  arrow(ctx, [[lx, 932], [lx, 980]]);
  process(ctx, lx - 20, 980, 160, 48, "Статус: рассчитана");
  arrow(ctx, [[145, 1028], [145, 1052], [lx, 1052]]);
  arrow(ctx, [[lx + 60, 1028], [lx + 60, 1052]]);
  arrow(ctx, [[lx, 1052], [lx, 1070]]);
  process(ctx, lx - bw / 2, 1070, bw, 50, "Записать результат и закрыть задание");
  arrow(ctx, [[lx, 1120], [lx, 1152]]);
  connector(ctx, lx, 1166, 1);
  arrow(ctx, [[lx, 1180], [lx, 1210]]);
  terminator(ctx, lx, 1232, 130, 34, "Конец");

  label(ctx, "Нет", lx + 130, 184);
  arrow(ctx, [[lx + 115, 196], [400, 196]]);
  connector(ctx, 418, 196, 1);

  const rx = 820;
  const rw = 250;
  label(ctx, "Нет", lx + 134, 516);
  arrow(ctx, [[lx + 125, 528], [560, 528]]);
  connector(ctx, 580, 528, 2);
  connector(ctx, rx, 70, 2);
  arrow(ctx, [[rx, 84], [rx, 100]]);
  process(ctx, rx - rw / 2, 100, rw, 46, "Записать только индекс");
  arrow(ctx, [[rx, 146], [rx, 168]]);
  decision(ctx, rx, 228, 240, 120, "Индекс не ниже 0,70?");
  label(ctx, "Да", rx - 108, 228);
  label(ctx, "Нет", rx + 16, 296);
  arrow(ctx, [[rx - 120, 228], [rx - 150, 228], [rx - 150, 360], [rx - 20, 360]]);
  process(ctx, rx - 170, 336, 150, 48, "Статус: критическая");
  arrow(ctx, [[rx, 288], [rx, 336]]);
  process(ctx, rx - 10, 336, 170, 48, "Статус: резервный");
  arrow(ctx, [[rx + 70, 384], [rx + 70, 408], [rx, 408]]);
  arrow(ctx, [[rx, 408], [rx, 426]]);
  process(ctx, rx - rw / 2, 426, rw, 50, "Перенести задание, пауза");
  arrow(ctx, [[rx, 476], [rx, 500]]);
  connector(ctx, rx, 516, 1);

  connector(ctx, 520, 728, 3);
  label(ctx, "Нет", lx + 124, 712);
  arrow(ctx, [[lx + 115, 728], [506, 728]]);
  connector(ctx, rx, 600, 3);
  arrow(ctx, [[rx, 614], [rx, 640]]);
  decision(ctx, rx, 710, 260, 140, "Попыток меньше пяти и сбой временный?");
  label(ctx, "Да", rx + 16, 788);
  label(ctx, "Нет", rx - 118, 710);
  arrow(ctx, [[rx, 780], [rx, 804]]);
  process(ctx, rx - rw / 2, 804, rw, 52, "Вернуть в очередь, экспоненциальная пауза");
  arrow(ctx, [[rx, 856], [rx, 888]]);
  connector(ctx, rx, 902, 1);
  arrow(ctx, [[rx - 130, 710], [rx - 150, 710], [rx - 150, 640]]);
  connector(ctx, rx - 150, 622, 2);

  ctx.font = `14px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("1 — к завершению    2 — резерв без модели    3 — ошибка вызова", 40, H - 28);
  save(canvas, "algo-score.png");
}

function screen(ctx, x, y, w, h, lines) {
  const r = 10;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.stroke();
  ctx.font = "15px Times New Roman";
  drawLines(ctx, lines, x + w / 2, y + h / 2, 15);
}

function band(ctx, x, y, w, h, title) {
  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(title, x + w / 2, y + 22);
}

function drawNav() {
  const W = 2200;
  const H = Math.round(W / (5868000 / 2474229));
  const { canvas, ctx } = canvasOf(W, H);
  band(ctx, 250, 24, 1900, 400, "Витрина");
  band(ctx, 250, 460, 1900, 430, "Кабинет");

  terminator(ctx, 120, 430, 170, 44, "Вход");
  arrow(ctx, [[205, 410], [280, 200]]);
  label(ctx, "покупатель", 250, 300);
  arrow(ctx, [[205, 450], [300, 640]]);
  label(ctx, "аналитик,", 230, 520);
  label(ctx, "администратор", 250, 540);

  const shop = [
    [280, 150, "Главная"],
    [500, 150, "Каталог"],
    [720, 150, "Карточка", "товара"],
    [940, 150, "Корзина"],
    [1160, 150, "Оформление"],
    [1400, 150, "Подтверждение"],
  ];
  shop.forEach(([x, y, ...t], i) => {
    screen(ctx, x, y, 180, 64, t);
    if (i) arrow(ctx, [[x - 40, y + 32], [x, y + 32]]);
  });
  screen(ctx, 1400, 270, 180, 64, ["Мои заказы"]);
  screen(ctx, 1620, 270, 180, 64, ["Профиль"]);
  arrow(ctx, [[1490, 214], [1490, 270]]);
  arrow(ctx, [[1580, 302], [1620, 302]]);

  screen(ctx, 300, 560, 250, 78, ["Аналитика:", "индекс и вероятность отказа"]);
  screen(ctx, 640, 540, 210, 64, ["Карточка сессии"]);
  screen(ctx, 940, 520, 250, 70, ["Тепловая карта", "и воспроизведение"]);
  screen(ctx, 640, 680, 210, 64, ["ИИ-помощник"]);
  arrow(ctx, [[550, 590], [640, 572]]);
  arrow(ctx, [[850, 572], [940, 555]]);
  arrow(ctx, [[760, 604], [760, 680]]);
  label(ctx, "агрегаты", 800, 660);

  screen(ctx, 1280, 560, 180, 58, ["Заказы"]);
  screen(ctx, 1500, 560, 180, 58, ["Товары"]);
  screen(ctx, 1720, 560, 200, 58, ["Пользователи"]);
  screen(ctx, 1500, 700, 180, 58, ["Настройки"]);
  arrow(ctx, [[1190, 555], [1280, 555]]);
  label(ctx, "администратор", 1460, 500);
  arrow(ctx, [[1460, 589], [1500, 589]]);
  arrow(ctx, [[1680, 589], [1720, 589]]);
  arrow(ctx, [[1590, 618], [1590, 700]]);

  ctx.font = `14px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("Покупатель после входа остается на витрине. Аналитик и администратор открывают кабинет.", 270, H - 18);
  save(canvas, "nav.png");
}

function box(ctx, x, y, w, h, lines, size = 14) {
  const r = 8;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.stroke();
  ctx.font = `${size}px ${FONT}`;
  drawLines(ctx, lines, x + w / 2, y + h / 2, size);
}

function drawDeploy() {
  const W = 1834;
  const H = 1000;
  const { canvas, ctx } = canvasOf(W, H);
  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(30, 16, 1770, 210);
  ctx.strokeRect(30, 270, 1770, 430);
  ctx.strokeRect(360, 740, 1120, 230);
  ctx.restore();
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText("Клиентский узел (браузер)", 915, 36);
  ctx.textAlign = "left";
  ctx.fillText("Серверный узел (Node.js 24 LTS, Express 5)", 48, 292);
  ctx.textAlign = "center";
  ctx.fillText("Интеллектуальный узел (Node.js 22 LTS)", 920, 778);

  box(ctx, 80, 70, 420, 70, ["Интернет-магазин", "React 19"]);
  box(ctx, 700, 70, 420, 70, ["JS-трекер", "сбор и маскирование"]);
  box(ctx, 1320, 70, 420, 70, ["Кабинет", "React 19"]);
  label(ctx, "HTTPS", 300, 180);
  label(ctx, "HTTPS, JSON", 900, 180);
  label(ctx, "HTTPS, JWT", 1500, 180);
  arrow(ctx, [[290, 140], [290, 248], [917, 248], [917, 318]]);
  arrow(ctx, [[910, 140], [910, 318]]);
  arrow(ctx, [[1530, 140], [1530, 248], [917, 248]]);

  box(ctx, 180, 318, 1480, 48, ["API Gateway: проверка токена или ключа, частота, схема"], 15);
  box(ctx, 80, 400, 280, 58, ["Авторизация"]);
  box(ctx, 400, 400, 280, 58, ["Магазин и заказы"]);
  box(ctx, 720, 400, 280, 58, ["Сборщик телеметрии"]);
  box(ctx, 1040, 400, 280, 58, ["Тепловые карты"]);
  box(ctx, 1360, 400, 360, 58, ["Сервис помощника", "только агрегаты"]);
  box(ctx, 80, 520, 360, 70, ["Фоновый обработчик", "признаки и индекс"]);
  box(ctx, 500, 500, 340, 110, ["PostgreSQL 16", "JSONB, очередь scoring_jobs"]);
  box(ctx, 900, 520, 360, 70, ["ScoringClient", "размыкатель цепи"]);
  arrow(ctx, [[917, 366], [220, 400]]);
  arrow(ctx, [[917, 366], [540, 400]]);
  arrow(ctx, [[917, 366], [860, 400]]);
  arrow(ctx, [[917, 366], [1180, 400]]);
  arrow(ctx, [[1540, 366], [1540, 400]]);
  arrow(ctx, [[260, 458], [260, 520]]);
  arrow(ctx, [[670, 555], [500, 555]]);
  arrow(ctx, [[840, 555], [900, 555]]);
  arrow(ctx, [[1080, 590], [1080, 740]]);
  label(ctx, "HTTPS, ключ сервиса", 1180, 670);

  box(ctx, 400, 800, 240, 64, ["ML API", "POST /v1/predict"]);
  box(ctx, 680, 800, 240, 64, ["Нормализация", "признаков"]);
  box(ctx, 960, 800, 240, 64, ["Модель", "TensorFlow.js"]);
  box(ctx, 1240, 800, 200, 90, ["Хранилище", "версий модели"]);
  arrow(ctx, [[640, 832], [680, 832]]);
  arrow(ctx, [[920, 832], [960, 832]]);
  arrow(ctx, [[1200, 832], [1240, 832]]);
  save(canvas, "deploy.png");
}

drawRage();
drawScore();
drawNav();
drawDeploy();
