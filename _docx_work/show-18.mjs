import fs from "node:fs";
const xml = fs.readFileSync("_docx_work/note_extract/word/document.xml", "utf8");
let i = 0, k = 0;
while ((i = xml.indexOf("18</w:t>", i)) !== -1) {
  const start = Math.max(0, i - 220);
  const chunk = xml.slice(start, i + 12).replace(/<[^>]+>/g, "");
  console.log("\n#", k, chunk);
  i += 8;
  k++;
}
