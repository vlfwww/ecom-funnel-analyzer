const fs = require("fs");
const xml = fs.readFileSync("_docx_work/extracted/word/document.xml", "utf8");
const rels = fs.readFileSync("_docx_work/extracted/word/_rels/document.xml.rels", "utf8");
const ridToTarget = {};
for (const m of rels.matchAll(/Id="(rId\d+)"[^>]*Target="([^"]+)"/g)) ridToTarget[m[1]] = m[2];
for (const m of rels.matchAll(/Target="([^"]+)"[^>]*Id="(rId\d+)"/g)) ridToTarget[m[2]] = m[1];

// Extract paragraphs in order with their images and text
const paras = [...xml.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map((pm) => {
  const p = pm[0];
  const imgs = [...p.matchAll(/r:embed="(rId\d+)"/g)].map((m) => ({
    id: m[1],
    file: ridToTarget[m[1]],
  }));
  const text = [...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");
  return { imgs, text };
});

const figs = [];
let pendingImgs = [];
for (const p of paras) {
  if (p.imgs.length) pendingImgs.push(...p.imgs);
  const cm = p.text.match(/Рисунок\s+(\d+\.\d+)\s*[–—\-]\s*(.+)/);
  if (cm) {
    figs.push({
      num: cm[1],
      title: cm[2].trim(),
      images: pendingImgs.slice(),
    });
    pendingImgs = [];
  } else if (p.text.trim().length > 40 && pendingImgs.length) {
    // long prose after images without caption — keep pending until caption
  }
}

const s3 = figs.filter((f) => f.num.startsWith("3."));
console.log(JSON.stringify(s3, null, 2));
fs.writeFileSync("_docx_work/figures-map.json", JSON.stringify(figs, null, 2));
console.log("wrote figures-map.json, total", figs.length);
