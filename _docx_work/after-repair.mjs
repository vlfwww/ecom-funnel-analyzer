import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);
const bad = xml.indexOf("<w:t");
let n = 0;
const re = /<w:t(?:\s[^>]*)?>\s*<(?:w:p|w:tbl)\b/g;
while (re.exec(xml)) n++;
console.log("text nodes containing a block", n);
console.log("generate tracker", xml.includes("Сгенерировать трекер"));
console.log("uc15", (xml.match(/UC-15/g) || []).length);
console.log("heading inside text", xml.includes('<w:t xml:space="preserve">2.4 Анализ требований'));

for (const name of ["image2.svg", "image4.svg"]) {
  const p = "_docx_work/extract/note-now/word/media/" + name;
  let s = fs.readFileSync(p, "utf8");
  s = s.replace(/^\uFEFF?<\?xml[^>]*\?>\s*/, "");
  fs.writeFileSync(p, s);
  console.log(name, s.slice(0, 40));
}
