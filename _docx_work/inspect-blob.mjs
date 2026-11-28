import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);
const token = '<w:t xml:space="preserve">';
const start = xml.indexOf(token + '<w:p w14:paraId="15F9031B"');
const end = xml.indexOf("</w:tbl>2.4 Анализ требований", start);
const blob = xml.slice(start + token.length, end + "</w:tbl>".length);
console.log("blob", blob.length);
console.log(blob.slice(0, 300).replace(/\s+/g, " "));
console.log("---TAIL---");
console.log(blob.slice(-250).replace(/\s+/g, " "));

function texts(s) {
  return [...s.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(" | ");
}
const uc9 = blob.indexOf("UC-9");
console.log("uc9 in blob", uc9);
console.log("cont count", blob.split("Продолжение таблицы 2.5").length - 1);
const cont = blob.lastIndexOf("Продолжение таблицы 2.5");
console.log("last cont", cont, texts(blob.slice(Math.max(0, cont - 200), cont + 400)).slice(0, 300));
