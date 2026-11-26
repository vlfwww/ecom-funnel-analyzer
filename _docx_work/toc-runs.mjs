import fs from "node:fs";
const xml = fs.readFileSync("_docx_work/note_extract/word/document.xml", "utf8");
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let m, i = 0;
while ((m = re.exec(xml))) {
  const text = [...m[0].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("|");
  if (i >= 95 && i <= 110) console.log(i, text.slice(0, 180));
  i++;
}
