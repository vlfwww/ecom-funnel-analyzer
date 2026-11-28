import fs from "node:fs";

const C = "#22242A";

function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
}

function markers() {
  return `
  <marker id="seq" viewBox="0 0 20 20" refX="11" refY="10" markerWidth="8" markerHeight="8" orient="auto">
    <path d="M1 5 L11 10 L1 15 Z" fill="${C}"/>
  </marker>
  <marker id="msgEnd" viewBox="0 0 20 20" refX="8" refY="5" markerWidth="12" markerHeight="12" orient="auto">
    <path d="M1 5 L1 2 L8 5 L1 8 Z" fill="#fff" stroke="${C}" stroke-width="1"/>
  </marker>
  <marker id="msgStart" viewBox="0 0 20 20" refX="6" refY="6" markerWidth="10" markerHeight="10" orient="auto">
    <circle cx="6" cy="6" r="3.2" fill="#fff" stroke="${C}" stroke-width="1"/>
  </marker>`;
}

function pool(x, y, w, h, label) {
  const lines = Array.isArray(label) ? label : [label];
  const cx = x + 15;
  const cy = y + h / 2;
  const y0 = cy - ((lines.length - 1) * 13) / 2;
  const tspans = lines
    .map((line, i) => `<tspan x="${cx}" dy="${i === 0 ? 0 : 13}">${esc(line)}</tspan>`)
    .join("");
  return `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="${C}" stroke-width="1.5"/>
  <path d="M${x + 28} ${y} V${y + h}" fill="none" stroke="${C}" stroke-width="1.5"/>
  <text x="${cx}" y="${y0}" fill="${C}" font-family="Arial" font-size="11" text-anchor="middle" transform="rotate(-90 ${cx} ${cy})">${tspans}</text>`;
}

function start(x, y) {
  return `<circle cx="${x}" cy="${y}" r="16" fill="#fff" stroke="${C}" stroke-width="2"/>`;
}
function end(x, y) {
  return `<circle cx="${x}" cy="${y}" r="16" fill="#fff" stroke="${C}" stroke-width="4"/>`;
}
function task(x, y, w, h, lines) {
  const tspans = lines
    .map((line, i) => {
      const dy = y + (h - lines.length * 13) / 2 + 11 + i * 13;
      return `<tspan x="${x + w / 2}" y="${dy}">${esc(line)}</tspan>`;
    })
    .join("");
  return `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#fff" stroke="${C}" stroke-width="2"/>
  <text fill="${C}" font-family="Arial" font-size="11" text-anchor="middle">${tspans}</text>`;
}
function gate(x, y, s, lines) {
  const c = s / 2;
  const tspans = lines
    .map(
      (line, i) =>
        `<tspan x="${x + c}" y="${y + c + 4 + (i - (lines.length - 1) / 2) * 12}">${esc(line)}</tspan>`,
    )
    .join("");
  return `
  <polygon points="${x},${y + c} ${x + c},${y} ${x + s},${y + c} ${x + c},${y + s}" fill="#fff" stroke="${C}" stroke-width="2"/>
  <text fill="${C}" font-family="Arial" font-size="10" text-anchor="middle">${tspans}</text>`;
}
function arrow(x1, y1, x2, y2) {
  return `<path d="M${x1} ${y1} L${x2} ${y2}" fill="none" stroke="${C}" stroke-width="1.6" marker-end="url(#seq)"/>`;
}
function message(d) {
  return `<path d="${d}" fill="none" stroke="${C}" stroke-width="1.4" stroke-dasharray="8 6" marker-start="url(#msgStart)" marker-end="url(#msgEnd)"/>`;
}
function label(x, y, lines, size = 10) {
  const tspans = lines
    .map((line, i) => `<tspan x="${x}" y="${y + i * 12}">${esc(line)}</tspan>`)
    .join("");
  return `<text fill="${C}" font-family="Arial" font-size="${size}" text-anchor="middle">${tspans}</text>`;
}

function svg(w, h, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>${markers()}</defs>
${body}
</svg>`;
}

const asIs = svg(
  860,
  360,
  `
${pool(6, 6, 848, 168, "Покупатель")}
${pool(6, 186, 848, 168, "Аналитик")}
${start(58, 90)}
${label(58, 118, ["Заход", "в магазин"])}
${task(108, 58, 128, 64, ["Каталог и", "карточка"])}
${task(268, 58, 120, 64, ["Корзина"])}
${gate(420, 50, 80, ["Заказ?"])}
${task(530, 28, 140, 52, ["Заказ создан"])}
${task(530, 96, 140, 52, ["Уход без следа", "причины"])}
${end(760, 54)}
${end(760, 122)}
${arrow(74, 90, 108, 90)}
${arrow(236, 90, 268, 90)}
${arrow(388, 90, 420, 90)}
${arrow(500, 74, 530, 54)}
${arrow(500, 106, 530, 122)}
${arrow(670, 54, 744, 54)}
${arrow(670, 122, 744, 122)}
${label(592, 24, ["да"], 10)}
${label(500, 128, ["нет"], 10)}

${start(58, 270)}
${label(58, 298, ["Падение доли", "заказов"])}
${task(120, 238, 140, 64, ["Сводка заказов", "по датам"])}
${task(300, 238, 150, 64, ["Нет координат,", "кликов и простоя"])}
${task(490, 238, 150, 64, ["Гипотеза", "записывается вручную"])}
${end(760, 270)}
${label(760, 298, ["Справка без", "проверки сессий"])}
${arrow(74, 270, 120, 270)}
${arrow(260, 270, 300, 270)}
${arrow(450, 270, 490, 270)}
${arrow(640, 270, 744, 270)}
${message("M600 148 V214")}
${label(700, 172, ["только факт заказа"])}
`,
);

const toBe = svg(
  860,
  520,
  `
${pool(6, 4, 848, 160, "Покупатель")}
${pool(6, 176, 848, 168, ["Программное", "средство"])}
${pool(6, 356, 848, 160, "Аналитик")}

${start(56, 84)}
${label(56, 112, ["Заход"])}
${task(100, 52, 150, 64, ["Каталог,", "корзина"])}
${task(290, 52, 170, 64, ["Шаги: корзина,", "доставка, оплата"])}
${task(500, 52, 160, 64, ["Подтверждение", "или уход"])}
${end(760, 84)}
${arrow(72, 84, 100, 84)}
${arrow(250, 84, 290, 84)}
${arrow(460, 84, 500, 84)}
${arrow(660, 84, 744, 84)}

${start(56, 260)}
${label(56, 288, ["Событие", "страницы"])}
${task(100, 228, 145, 64, ["Трекер: клики,", "курсор, маска"])}
${task(275, 228, 155, 64, ["Сервер: индекс", "и очередь"])}
${task(460, 228, 165, 64, ["Микросервис:", "вероятность отказа"])}
${end(760, 260)}
${label(760, 288, ["Статус", "сохранен"])}
${arrow(72, 260, 100, 260)}
${arrow(245, 260, 275, 260)}
${arrow(430, 260, 460, 260)}
${arrow(625, 260, 744, 260)}

${start(56, 436)}
${label(56, 464, ["Открыт", "кабинет"])}
${task(100, 404, 145, 64, ["Список сессий", "по индексу"])}
${task(275, 404, 165, 64, ["Тепловая карта и", "воспроизведение"])}
${task(470, 404, 145, 64, ["Вопрос", "помощнику"])}
${end(760, 436)}
${label(760, 464, ["Гипотеза", "по шагу"])}
${arrow(72, 436, 100, 436)}
${arrow(245, 436, 275, 436)}
${arrow(440, 436, 470, 436)}
${arrow(615, 436, 744, 436)}

${message("M580 116 V176")}
${label(650, 156, ["события"])}
${message("M760 292 V356")}
${label(800, 330, ["метрики"])}
`,
);

fs.writeFileSync("_docx_work/bpmn-as-is.svg", asIs, "utf8");
fs.writeFileSync("_docx_work/bpmn-to-be.svg", toBe, "utf8");
console.log("svg", asIs.length, toBe.length);
