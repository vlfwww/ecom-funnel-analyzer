import fs from "node:fs";
const xml = fs.readFileSync("_docx_work/note_extract/word/document.xml", "utf8");
for (const n of ["Node.js 24", "LTS", "18</w:t>", ">18<"]) {
  let c = 0, i = 0;
  while ((i = xml.indexOf(n, i)) !== -1) { c++; i += n.length; }
  console.log(c, n);
}
const i = xml.indexOf("Node.js 24");
console.log(xml.slice(i, i + 800));
