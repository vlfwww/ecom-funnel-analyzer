import fs from "fs";

const p = "_docx_work/extract/sec3-live/word/document.xml";
let x = fs.readFileSync(p, "utf8");
const bad = ' xml:space="preserve" xml:space="preserve"';
const good =
  "Горизонтальная прокрутка страницы на всех ширинах исключена: широкая таблица сессий прокручивается в своей области, а заказы выводятся карточками. Требование UI-1 охватывает мониторы, ноутбуки и планшеты; макеты для смартфонов выполнены дополнительно, поскольку магазином пользуются и с мобильных устройств.";
if (!x.includes(bad)) throw new Error("bad text missing");
x = x.replace(bad, good);
const old =
  "на узком экране каталог выводится в две колонки, а таблица сессий заменяется карточками с теми же показателями и статусами.";
const neu =
  "на узком экране каталог выводится в две колонки, заказы показываются карточками, а таблица сессий прокручивается в своей области и сохраняет те же показатели и статусы.";
if (!x.includes(old)) throw new Error("fig 3.15 sentence missing");
x = x.replace(old, neu);
fs.writeFileSync(p, x);
console.log("fixed");
