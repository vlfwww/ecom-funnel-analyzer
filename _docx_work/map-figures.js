const fs = require("fs");
const xml = fs.readFileSync("_docx_work/extracted/word/document.xml", "utf8");
const rels = fs.readFileSync("_docx_work/extracted/word/_rels/document.xml.rels", "utf8");
const ridToTarget = {};
for (const m of rels.matchAll(/Id="(rId\d+)"[^>]*Target="([^"]+)"/g)) ridToTarget[m[1]] = m[2];
for (const m of rels.matchAll(/Target="([^"]+)"[^>]*Id="(rId\d+)"/g)) ridToTarget[m[2]] = m[1];

const figs = [];
let lastImages = [];
const re = /<(?:a:blip[^>]*r:embed="(rId\d+)"|w:t[^>]*>([^<]*))>/g;
let m;
while ((m = re.exec(xml))) {
  if (m[1]) lastImages.push(m[1]);
  if (m[2]) {
    const cm = m[2].match(/Рисунок\s+(\d+\.\d+)\s*[–—\-]?\s*(.*)/);
    if (cm) {
      figs.push({
        num: cm[1],
        title: cm[2],
        images: lastImages.map((id) => ({ id, file: ridToTarget[id] })),
      });
      lastImages = [];
    }
  }
}
console.log(JSON.stringify(figs.filter((f) => f.num.startsWith("3.")), null, 2));
console.log("---ALL---");
console.log(JSON.stringify(figs.map((f) => ({ num: f.num, title: f.title, files: f.images.map((i) => i.file) })), null, 2));
