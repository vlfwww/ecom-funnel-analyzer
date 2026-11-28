import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);

function plain(i, n = 400) {
  return xml
    .slice(i, i + n)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 240);
}

for (const i of [353083, 360000, 400000, 470000, 940000, 1000000, 1070000]) {
  console.log("\n---", i);
  console.log(plain(i));
}
