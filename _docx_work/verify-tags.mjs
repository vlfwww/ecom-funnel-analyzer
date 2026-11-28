import fs from "fs";
const xml = fs.readFileSync("_docx_work/extract/live-note/word/document.xml", "utf8");
const open = [...xml.matchAll(/<w:p[\s>]/g)].length;
const close = [...xml.matchAll(/<\/w:p>/g)].length;
const self = [...xml.matchAll(/<w:p[\s][^>]*\/>/g)].length;
console.log({ open, close, self, delta: open - close });
const i = xml.indexOf("Проверка охватывает");
console.log("ver at", i);
if (i > 0) {
  const s = xml.lastIndexOf("<w:p ", i);
  console.log(xml.slice(s, s + 900));
}
const j = xml.indexOf("Пользователь – учетная");
const s2 = xml.lastIndexOf("<w:p ", j);
console.log("\nDESC", xml.slice(s2, s2 + 500));
