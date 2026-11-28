import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/from-docx.xml",
  "utf8"
);
function show(needle) {
  const i = xml.indexOf(needle);
  const start = xml.lastIndexOf("<w:p ", i);
  const end = xml.indexOf("</w:p>", i) + 6;
  const p = xml.slice(start, end);
  console.log("\n==", needle.slice(0, 40), "bold", p.includes("<w:b/>"), "len", p.length);
  const rpr = p.match(/<w:rPr>[\s\S]*?<\/w:rPr>/);
  console.log(rpr ? rpr[0].slice(0, 300) : "no rpr");
}
show("двенадцати таблиц");
show("Связи на рисунке 3.6");
show("Типы данных выбраны по характеру");
show("email (UNIQUE, если задан)");
show("История смены статуса заказа");
