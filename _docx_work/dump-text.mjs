import fs from "node:fs";
import path from "node:path";

const xmlPath = process.argv[2];
const outPath = process.argv[3];
const xml = fs.readFileSync(xmlPath, "utf8");

function decode(s) {
  return s
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<w:br\/>/g, "\n")
    .replace(/<w:cr\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

const paras = [];
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let m;
let i = 0;
while ((m = re.exec(xml))) {
  const p = m[0];
  const style = (p.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] || "";
  const texts = [...p.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]);
  let text = texts.join("");
  text = text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
  const hasDrawing = p.includes("<w:drawing") || p.includes("<w:pict");
  paras.push({ i, style, text, hasDrawing, len: p.length });
  i++;
}

const lines = paras.map((p) => {
  const mark = p.hasDrawing ? " [DRAW]" : "";
  return `${String(p.i).padStart(4)} | ${p.style.padEnd(18)} | ${p.text}${mark}`;
});
fs.writeFileSync(outPath, lines.join("\n"), "utf8");
console.log("paras", paras.length, "out", outPath);
