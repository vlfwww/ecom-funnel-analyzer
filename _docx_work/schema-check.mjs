import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);
const openTbl = (xml.match(/<w:tbl[\s>]/g) || []).length;
const closeTbl = (xml.match(/<\/w:tbl>/g) || []).length;
const openTr = (xml.match(/<w:tr[\s>]/g) || []).length;
const closeTr = (xml.match(/<\/w:tr>/g) || []).length;
const openTc = (xml.match(/<w:tc[\s>]/g) || []).length;
const closeTc = (xml.match(/<\/w:tc>/g) || []).length;
console.log({ openTbl, closeTbl, openTr, closeTr, openTc, closeTc });

let empty = 0;
const re = /<w:tc[\s>][\s\S]*?<\/w:tc>/g;
let m;
while ((m = re.exec(xml))) {
  if (!m[0].includes("<w:p")) empty++;
}
console.log("cells without paragraph", empty);

const ids = [...xml.matchAll(/w14:paraId="([^"]+)"/g)].map((x) => x[1]);
const seen = new Set();
let dups = 0;
for (const id of ids) {
  if (seen.has(id)) dups++;
  seen.add(id);
}
console.log("paraIds", ids.length, "dups", dups);

const docPr = [...xml.matchAll(/wp:docPr id="(\d+)"/g)].map((x) => x[1]);
const seen2 = new Set();
let dd = 0;
for (const id of docPr) {
  if (seen2.has(id)) dd++;
  seen2.add(id);
}
console.log("docPr", docPr.length, "dups", dd);
