import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);
const token = '<w:t xml:space="preserve"><w:p w14:paraId="15F9031B"';
const start = xml.indexOf(token);
console.log("start", start, "count", xml.split(token).length - 1);
console.log("BEFORE", xml.slice(start - 450, start + 40));
const tblEnd = xml.indexOf("</w:tbl>2.4 Анализ требований", start);
console.log("tblEnd", tblEnd, "inserted", tblEnd - start);
console.log("TAIL", xml.slice(tblEnd, tblEnd + 120));
