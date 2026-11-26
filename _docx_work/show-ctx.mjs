import fs from "node:fs";
const xml = fs.readFileSync("_docx_work/note_extract/word/document.xml", "utf8");
function around(needle, n = 180) {
  let i = 0;
  let k = 0;
  while ((i = xml.indexOf(needle, i)) !== -1 && k < 6) {
    console.log("\n---", needle, k, "at", i);
    console.log(xml.slice(Math.max(0, i - n), i + needle.length + n).replace(/\n/g, " "));
    i += needle.length;
    k++;
  }
}
around("PostgreSQL");
around("100 с");
around("Ключевые слова");
around("Пароль всех трех");
around("95,96");
