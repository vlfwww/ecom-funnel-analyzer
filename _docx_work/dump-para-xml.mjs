import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note/word/document.xml",
  "utf8"
);
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let i = 0;
let m;
const paras = [];
while ((m = re.exec(xml))) {
  if (i >= 1216 && i <= 1224) paras.push({ i, xml: m[0] });
  if (i === 2202) paras.push({ i, xml: m[0].slice(0, 2500) });
  i++;
}
const out = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/para-samples.txt";
fs.writeFileSync(
  out,
  paras
    .map((p) => `\n\n===== P ${p.i} len ${p.xml.length} =====\n` + p.xml.slice(0, 4000))
    .join("\n")
);
console.log("paras", paras.map((p) => p.i + ":" + p.xml.length).join(", "));
