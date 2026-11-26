import fs from "node:fs";
const xml = fs.readFileSync("_docx_work/note_extract/word/document.xml", "utf8");
function around(needle, n = 250) {
  let i = xml.indexOf(needle);
  console.log("\n====", needle, i);
  if (i < 0) return;
  console.log(xml.slice(i - 80, i + needle.length + n));
}
around("PostgreSQL 18");
around("18-й");
around("99 тест-кейсов");
around("E2E-07");
around("арифметики");
around("Версия PostgreSQL");
