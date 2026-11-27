import fs from "node:fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/before-document.xml",
  "utf8"
);
const re = /<w:p[ >][\s\S]*?<\/w:p>|<w:tbl[ >][\s\S]*?<\/w:tbl>/g;
const blocks = [];
let m;
while ((m = re.exec(xml))) blocks.push(m[0]);

const i = blocks.findIndex((b) => b.includes("Продолжение таблицы 3.5") && !b.startsWith("<w:tbl"));
console.log("para index", i);
console.log(blocks[i].slice(0, 1500));
console.log("---TBL HEAD---");
const tbl = blocks[i + 1];
console.log("tblHeader", (tbl.match(/tblHeader/g) || []).length, "cantSplit", (tbl.match(/cantSplit/g) || []).length);
console.log(tbl.slice(0, 800));

const j = blocks.findIndex((b) => b.includes("Рисунок 3.4") || b.includes("Рисунок 3.1 –"));
console.log("\nfig caption nearby", j);
