import fs from "node:fs";
const xml = fs.readFileSync("_docx_work/note_extract/word/document.xml", "utf8");
let i = 0;
let k = 0;
while ((i = xml.indexOf("Express 5", i)) !== -1 && k < 8) {
  console.log("\n====", k, i);
  console.log(xml.slice(i, i + 500).replace(/<[^>]+>/g, "|"));
  i += 9;
  k++;
}
console.log("\n\n==== table e2e area");
const j = xml.indexOf("95,96 %");
console.log(xml.slice(j - 2500, j + 80).replace(/<w:t[^>]*>/g, "\nT:").replace(/<[^>]+>/g, ""));
