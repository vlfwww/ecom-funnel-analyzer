import fs from "node:fs";

const xml = fs.readFileSync(process.argv[2], "utf8");
const from = Number(process.argv[3] || 0);
const to = Number(process.argv[4] || 20);
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let m;
let i = 0;
const out = [];
while ((m = re.exec(xml))) {
  if (i >= from && i <= to) {
    const p = m[0];
    const pPr = (p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || ["(no pPr)"])[0];
    const rPr = (p.match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || ["(no rPr)"])[0];
    const text = [...p.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("").slice(0, 80);
    out.push(`\n===== P${i} ${text}`);
    out.push("PPR " + pPr.slice(0, 1200));
    out.push("RPR " + rPr.slice(0, 800));
  }
  i++;
}
fs.writeFileSync(process.argv[5], out.join("\n"), "utf8");
console.log("wrote", process.argv[5], "paras scanned", i);
