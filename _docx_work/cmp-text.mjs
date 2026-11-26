import fs from "node:fs";

function texts(file) {
  const xml = fs.readFileSync(file, "utf8");
  const re = /<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g;
  const out = [];
  let m;
  while ((m = re.exec(xml))) out.push(m[1]);
  return out;
}
const cur = texts("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_cur/word/document.xml");
const bak = texts("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_bak/word/document.xml");
const start = "Рост стоимости привлечения";
const end = "5 РУКОВОДСТВО ПО УСТАНОВКЕ";
function slice(arr) {
  const i = arr.findIndex((t) => t.includes(start));
  const j = arr.findIndex((t, k) => k > i && t.includes(end));
  return arr.slice(i, j < 0 ? arr.length : j);
}
const c = slice(cur);
const b = slice(bak);
const lines = [`cur texts ${c.length} bak ${b.length}`];
let i = 0;
let j = 0;
let n = 0;
while (i < c.length && j < b.length && n < 60) {
  if (c[i] === b[j]) {
    i++;
    j++;
    continue;
  }
  lines.push(`C ${i}: ${c[i].slice(0, 140)}`);
  lines.push(`B ${j}: ${b[j].slice(0, 140)}`);
  lines.push("---");
  i++;
  j++;
  n++;
}
lines.push(`aligned rest cur ${c.length - i} bak ${b.length - j}`);
fs.writeFileSync("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/text-diff.txt", lines.join("\n"), "utf8");
console.log(lines.slice(0, 12).join("\n"));
console.log("diff pairs", n);
