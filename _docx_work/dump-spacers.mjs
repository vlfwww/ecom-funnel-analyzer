import fs from "fs";
const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note-now2/unzipped/word/document.xml",
  "utf8"
);
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let i = 0, m;
while ((m = re.exec(xml))) {
  if (i === 2196 || i === 2197 || i === 2201 || i === 2207) {
    console.log("\n====", i, "====\n", m[0]);
  }
  i++;
}
const ids = [...xml.matchAll(/<wp:docPr id="(\d+)"/g)].map((x) => +x[1]);
console.log("\nmax docPr", Math.max(...ids), "count", ids.length);
const paraIds = [...xml.matchAll(/w14:paraId="([0-9A-F]+)"/g)].length;
console.log("paraIds", paraIds);
