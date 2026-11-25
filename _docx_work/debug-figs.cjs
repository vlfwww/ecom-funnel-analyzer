const fs = require("fs");
const xml = fs.readFileSync("_docx_work/extracted/word/document.xml", "utf8");
const texts = [...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map(m => m[1]);
const joined = texts.join("");
const idx = [];
for (const m of joined.matchAll(/Рисунок[^Р]{0,80}/g)) idx.push(m[0]);
console.log("found captions samples:", idx.slice(0, 40));
console.log("total Рисунок:", (joined.match(/Рисунок/g) || []).length);
// find image embeds near "3.7"
const pos = joined.indexOf("3.7");
console.log("pos 3.7 in joined text", pos);
// show unique image rIds
const imgs = [...xml.matchAll(/r:embed="(rId\d+)"/g)].map(m => m[1]);
console.log("embeds", imgs);
