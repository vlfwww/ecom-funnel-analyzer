import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);

function textOf(s) {
  return [...s.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");
}

let from = 0;
let n = 0;
while (true) {
  const i = xml.indexOf("Сгенерировать трекер", from);
  if (i < 0) break;
  const cellStart = xml.lastIndexOf("<w:tc", i);
  const cellEnd = xml.indexOf("</w:tc>", i) + 6;
  const cell = xml.slice(cellStart, cellEnd);
  const paras = [...cell.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map((m) => textOf(m[0]));
  console.log("\n#", ++n, "at", i, "paras", paras.length);
  paras.forEach((p) => console.log(" -", p.slice(0, 180)));
  from = i + 10;
}
