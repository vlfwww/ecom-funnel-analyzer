import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note-now2/unzipped/word/document.xml",
  "utf8"
);
const rels = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note-now2/unzipped/word/_rels/document.xml.rels",
  "utf8"
);
const ct = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note-now2/unzipped/[Content_Types].xml",
  "utf8"
);

const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let i = 0;
let m;
const hits = [];
while ((m = re.exec(xml))) {
  const p = m[0];
  if (p.includes("Рисунок 3.16") || p.includes("Рисунок 3.17") || p.includes("Рисунок 3.5 ") || p.includes("Описанные алгоритмы реализуют")) {
    hits.push({ i, len: p.length, start: m.index, xml: p });
  }
  i++;
}
console.log("total paras", i);
for (const h of hits) {
  const text = [...h.xml.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((t) => t[1]).join("");
  const style = (h.xml.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] || "-";
  const hasDraw = h.xml.includes("<w:drawing");
  console.log(`\nP${h.i} style=${style} draw=${hasDraw} text=${text.slice(0, 180)}`);
  const pPr = h.xml.match(/<w:pPr>[\s\S]*?<\/w:pPr>/);
  console.log("pPr", pPr ? pPr[0].slice(0, 800) : "none");
}

const cap = hits.find((h) => h.xml.includes("Рисунок 3.16"));
const drawIdx = cap.i - 1;
let j = 0;
let dm;
const re2 = /<w:p[ >][\s\S]*?<\/w:p>/g;
while ((dm = re2.exec(xml))) {
  if (j === drawIdx) {
    const p = dm[0];
    const pPr = p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/);
    const ext = [...p.matchAll(/cx="(\d+)" cy="(\d+)"/g)].map((x) => `${x[1]}x${x[2]}`);
    const rid = [...p.matchAll(/r:embed="([^"]+)"/g)].map((x) => x[1]);
    const name = [...p.matchAll(/name="([^"]+)"/g)].slice(0, 6).map((x) => x[1]);
    console.log("\nDRAW P", j, "len", p.length);
    console.log("pPr", pPr ? pPr[0] : "none");
    console.log("ext", ext.join(" | "));
    console.log("rid", rid.join(","));
    console.log("names", name.join(" | "));
    fs.writeFileSync(
      "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/fig316-draw.xml",
      p
    );
    break;
  }
  j++;
}

const ids = [...rels.matchAll(/Id="(rId\d+)"[^>]*Target="media\/([^"]+)"/g)];
console.log("\nmedia rels", ids.length);
console.log(ids.map((x) => `${x[1]} ${x[2]}`).join("\n"));
const maxRid = Math.max(...[...rels.matchAll(/Id="rId(\d+)"/g)].map((x) => +x[1]));
console.log("max rId", maxRid);
const maxImg = Math.max(
  ...[...rels.matchAll(/image(\d+)\./g)].map((x) => +x[1]),
  0
);
console.log("max image", maxImg);
console.log("content types png", ct.includes("image/png"));
const sect = xml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>/g);
console.log("sect count", sect ? sect.length : 0);
if (sect) console.log(sect[sect.length - 1].slice(0, 1500));
