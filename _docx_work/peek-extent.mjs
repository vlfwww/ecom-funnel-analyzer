import fs from "fs";
const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);
for (const id of ["rId9", "rId11", "rId14"]) {
  const i = xml.indexOf(`r:embed="${id}"`);
  console.log("\n====", id, i);
  console.log(xml.slice(i - 200, i + 200).replace(/\s+/g, " "));
}
const n = (xml.match(/wp:extent/g) || []).length;
console.log("\nextents", n);
const sample = xml.indexOf("wp:extent");
console.log(xml.slice(sample, sample + 80));
