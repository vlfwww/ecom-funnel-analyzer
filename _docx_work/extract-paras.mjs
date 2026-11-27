import fs from "fs";

const src = process.argv[2];
const out = process.argv[3];
const xml = fs.readFileSync(src, "utf8");

function decode(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

const paras = [];
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let m;
while ((m = re.exec(xml))) {
  const p = m[0];
  const style = (p.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] || "";
  let text = "";
  const tRe = /<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>/g;
  let t;
  while ((t = tRe.exec(p))) {
    if (t[0] === "<w:tab/>") text += "\t";
    else if (t[0] === "<w:br/>") text += "\n";
    else text += decode(t[1]);
  }
  text = text.replace(/\s+/g, " ").trim();
  if (!text && !style) continue;
  paras.push({ style, text });
}

const lines = paras.map((p, i) => `${String(i).padStart(4, "0")}\t${p.style}\t${p.text}`);
fs.writeFileSync(out, lines.join("\n"), "utf8");
console.log("paras", paras.length, "->", out);
