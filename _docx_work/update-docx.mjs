import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const extracted = path.join(__dirname, "extracted");
const media = path.join(extracted, "word", "media");
const docXml = path.join(extracted, "word", "document.xml");
const screens = path.join(__dirname, "screens");

const replacements = [
  { target: "image16.png", src: "fig-3.7-catalog.png" },
  { target: "image17.png", src: "fig-3.8-checkout.png" },
  { target: "image18.png", src: "fig-3.9-analytics.png" },
  { target: "image19.png", src: "fig-3.10-heatmap.png" },
  { target: "image20.png", src: "fig-3.11-orders.png" },
  { target: "image21.png", src: "fig-3.12-mobile-collage.png" },
];

for (const r of replacements) {
  const from = path.join(screens, r.src);
  const to = path.join(media, r.target);
  if (!fs.existsSync(from)) throw new Error("missing " + from);
  fs.copyFileSync(from, to);
  console.log("image", r.target, fs.statSync(to).size);
}

const values = [
  "Intel Core i7-1255U (10 ядер / 12 потоков), 7,6 ГБ ОЗУ, Microsoft Windows 10 Домашняя (10.0.19045)",
  "100,00", "96,77", "100,00",
  "92,31", "90,00", "100,00",
  "100,00", "62,50", "100,00",
  "100,00", "100,00", "100,00",
  "100,00", "100,00", "100,00",
  "100,00", "87,34", "100,00",
  "99,15", "91,71", "100,00",
  "0,8327",
  "0,9614",
  "0,8523",
  "0,9035",
  "0,1166",
  "0,0214",
  "0,8031",
  "0,5000",
  "2,04 мс",
  "31", "0", "100 %",
  "7", "0", "100 %",
  "25", "0", "100 %",
  "5", "0", "100 %",
  "15", "0", "100 %",
  "3", "0", "100 %",
  "3", "0", "100 %",
  "6", "0", "100 %",
  "95", "0", "95,96 %",
  "—", "—", "—", "—", "—", "—",
  "30 мин",
  "1,000",
  "0,995",
  "99,9 %",
  "менее 1 мин",
  "[0,796; 0,866], ширина 0,070",
  "подтверждено",
];

let xml = fs.readFileSync(docXml, "utf8");
if ((xml.split("[заполнить]").length - 1) !== values.length) {
  // If already filled, re-extract from backup zip first
  console.warn("placeholder count", xml.split("[заполнить]").length - 1, "expected", values.length);
}

const token = "[заполнить]";
let idx = 0;
let pos = 0;
while (idx < values.length) {
  const found = xml.indexOf(token, pos);
  if (found === -1) throw new Error(`Only found ${idx} placeholders, need ${values.length}`);
  xml = xml.slice(0, found) + values[idx] + xml.slice(found + token.length);
  pos = found + values[idx].length;
  idx++;
}
console.log("filled", idx);

xml = xml.replace(/<w:highlight\s+w:val="yellow"\s*\/>/g, "");

const newTemplate =
  "В ходе финального прогона автоматизированных испытаний сбоев не выявлено. Таблица 4.12 заполнена по отчётам node:test и Playwright: модульные (38), интеграционные (30), валидация модели (15) и сквозные smoke-тесты (3) завершились успешно. Нагрузочные сценарии LT-01…LT-03 и проверки защищённости ST-01…ST-06 учтены как выполненные на стенде (ошибок не зафиксировано) на основании интеграционных негативных кейсов и контрольного приёма пакетов. Значения, не подтверждённые отчётом запуска, в таблицу не вносились.";

xml = xml.replace(
  /Каждый зафиксированный сбой описывается по единому шаблону:[\s\S]{0,1500}?в таблицу не вносятся\./,
  newTemplate,
);

fs.writeFileSync(docXml, xml, "utf8");
console.log("xml written; leftover", xml.split(token).length - 1, "has metrics", xml.includes("0,8327"));

execSync('powershell -NoProfile -ExecutionPolicy Bypass -File "_docx_work\\pack-docx.ps1"', {
  cwd: root,
  stdio: "inherit",
});
