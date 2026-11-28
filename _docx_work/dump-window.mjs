import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note-now2/unzipped/word/document.xml",
  "utf8"
);
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let i = 0;
let m;
const lines = [];
while ((m = re.exec(xml))) {
  if (i >= 2188 && i <= 2235) {
    const p = m[0];
    const text = [...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((t) => t[1]).join("");
    const draw = (p.match(/<w:drawing/g) || []).length;
    const pict = (p.match(/<w:pict/g) || []).length;
    const obj = (p.match(/<w:object/g) || []).length;
    const blip = [...p.matchAll(/r:embed="([^"]+)"/g)].map((x) => x[1]).join(",");
    lines.push(
      `${i}\tlen=${p.length}\tdraw=${draw}\tpict=${pict}\tobj=${obj}\trid=${blip}\t${text.slice(0, 140).replace(/\s+/g, " ")}`
    );
  }
  i++;
}
fs.writeFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/fig-window.txt",
  lines.join("\n")
);
console.log(lines.join("\n"));
