import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);

function plain(i, n) {
  return xml
    .slice(i, i + n)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 500);
}

console.log("FIRST\n", plain(353083, 2500));
console.log("\nSECOND\n", plain(934857, 2500));
