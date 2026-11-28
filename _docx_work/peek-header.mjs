import fs from "fs";
const row = fs.readFileSync("_docx_work/dict-row0.xml", "utf8");
const cells = [...row.matchAll(/<w:tc>[\s\S]*?<\/w:tc>/g)].map((m) => m[0]);
console.log("cells", cells.length);
for (const c of cells) {
  const pPr = (c.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [""])[0];
  const rPr = (c.match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [""])[0];
  const t = [...c.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");
  console.log("---", t);
  console.log(pPr);
  console.log(rPr);
}
