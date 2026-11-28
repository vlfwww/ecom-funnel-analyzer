import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);
const mark = xml.indexOf("</w:tbl>2.4 Анализ требований");
const cont = xml.lastIndexOf("Продолжение таблицы 2.5", mark);
const start = xml.lastIndexOf("<w:p ", cont - 1);
fs.writeFileSync("_docx_work/break-before.txt", xml.slice(start - 1500, cont + 120), "utf8");
fs.writeFileSync("_docx_work/break-after.txt", xml.slice(mark - 200, mark + 900), "utf8");
console.log("wrote", start, cont, mark);
