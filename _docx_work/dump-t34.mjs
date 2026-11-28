import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/document.xml",
  "utf8"
);
const needle = "Метаданные тепловых карт";
const i = xml.indexOf(needle);
console.log("idx", i);
const trStart = xml.lastIndexOf("<w:tr", i);
const trEnd = xml.indexOf("</w:tr>", i) + "</w:tr>".length;
const row = xml.slice(trStart, trEnd);
fs.writeFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/heat-row.xml",
  row
);
console.log("row len", row.length);

const pStart = xml.lastIndexOf("<w:p ", xml.indexOf("одиннадцать таблиц"));
const pEnd = xml.indexOf("</w:p>", xml.indexOf("одиннадцать таблиц")) + 6;
fs.writeFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/p-eleven.xml",
  xml.slice(pStart, pEnd)
);
console.log("p len", pEnd - pStart);
