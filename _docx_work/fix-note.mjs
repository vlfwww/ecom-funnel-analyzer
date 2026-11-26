import fs from "node:fs";
import path from "node:path";

const root = "D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work";
const curDir = path.join(root, "_cmp_cur");
const bakDir = path.join(root, "_cmp_bak");
const xmlPath = path.join(curDir, "word/document.xml");
const relsPath = path.join(curDir, "word/_rels/document.xml.rels");
const media = path.join(curDir, "word/media");
const figure = path.join(root, "mobile-screens/figure-3-12.png");

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function drawings(source) {
  const out = [];
  const re = /<w:drawing>[\s\S]*?<\/w:drawing>/g;
  let m;
  while ((m = re.exec(source))) out.push({ start: m.index, end: m.index + m[0].length, xml: m[0] });
  return out;
}
function pairsOf(draw) {
  return [...draw.matchAll(/cx="(\d+)" cy="(\d+)"/g)].map((m) => ({ cx: Number(m[1]), cy: Number(m[2]) }));
}

fs.copyFileSync(path.join(media, "image19.png"), path.join(media, "image37.png"));
fs.copyFileSync(path.join(bakDir, "word/media/image19.png"), path.join(media, "image19.png"));
fs.copyFileSync(figure, path.join(media, "image21.png"));

let xml = fs.readFileSync(xmlPath, "utf8");
const bakXml = fs.readFileSync(path.join(bakDir, "word/document.xml"), "utf8");
const curD = drawings(xml);
const bakD = drawings(bakXml);
if (curD.length < 34 || bakD.length < 20) throw new Error(`draw counts ${curD.length} ${bakD.length}`);

const fig = pngSize(path.join(media, "image21.png"));
const bakWidth = pairsOf(bakD[17].xml)[0].cx;
const figCy = Math.round((bakWidth * fig.h) / fig.w);

let out = "";
let pos = 0;
for (let i = 0; i < curD.length; i++) {
  out += xml.slice(pos, curD[i].start);
  let body = curD[i].xml;
  if (i < bakD.length && i !== 17) {
    const pairs = pairsOf(bakD[i].xml);
    let k = 0;
    const next = body.replace(/cx="\d+" cy="\d+"/g, () => {
      const p = pairs[Math.min(k, pairs.length - 1)];
      k += 1;
      return `cx="${p.cx}" cy="${p.cy}"`;
    });
    if (k !== pairs.length) console.warn(`pair count drawing ${i}: cur ${k} bak ${pairs.length}`);
    body = next;
  }
  if (i === 17) {
    body = body.replace(/cx="\d+" cy="\d+"/g, `cx="${bakWidth}" cy="${figCy}"`);
  }
  if (i === 29) body = body.replace('r:embed="rId26"', 'r:embed="rId46"');
  out += body;
  pos = curD[i].end;
}
out += xml.slice(pos);
xml = out;

if ((xml.match(/r:embed="rId26"/g) || []).length !== 1) throw new Error("rId26 count");
if (!xml.includes('r:embed="rId46"')) throw new Error("rId46 missing");

const bibStart = xml.indexOf("СПИСОК ИСПОЛЬЗОВАННЫХ");
const bibEnd = xml.indexOf("ПРИЛОЖЕНИЕ", bibStart);
if (bibStart < 0 || bibEnd < 0) throw new Error("bib bounds");
const mid = xml.slice(bibStart, bibEnd);
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let last = 0;
let m;
let n = 0;
const chunks = [];
const kept = [];
while ((m = re.exec(mid))) {
  chunks.push(mid.slice(last, m.index));
  const p = m[0];
  const text = [...p.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("");
  last = m.index + p.length;
  if (text.includes("ГОСТ")) continue;
  if (/^\d+\s/.test(text.trim())) {
    n += 1;
    const replaced = p.replace(/<w:t([^>]*)>(\d+)(\s)/, `<w:t$1>[${n}]$3`);
    if (replaced === p) throw new Error("number not replaced: " + text.slice(0, 50));
    kept.push(text.replace(/^\d+\s/, `[${n}] `).slice(0, 90));
    chunks.push(replaced);
  } else chunks.push(p);
}
chunks.push(mid.slice(last));
if (n < 10) throw new Error("too few sources " + n);
xml = xml.slice(0, bibStart) + chunks.join("") + xml.slice(bibEnd);
const sourcesBefore = (xml.match(/19 источников/g) || []).length;
xml = xml.replace(/19 источников/g, `${n} источников`);

let rels = fs.readFileSync(relsPath, "utf8");
if (rels.includes("rId46")) throw new Error("rId46 already used");
rels = rels.replace(
  "</Relationships>",
  '<Relationship Id="rId46" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image37.png"/></Relationships>',
);

fs.writeFileSync(xmlPath, xml);
fs.writeFileSync(relsPath, rels);

const check = drawings(xml);
const lines = check.map((d, i) => {
  const ext = pairsOf(d.xml)[0];
  const aspect = (ext.cx / ext.cy).toFixed(3);
  return `${i} ${(ext.cx / 360000).toFixed(2)}x${(ext.cy / 360000).toFixed(2)}cm ${aspect}`;
});
console.log(lines.join("\n"));
console.log("sources", n);
console.log(kept.join("\n"));
console.log("19 источников replaced", sourcesBefore, "gost left", (xml.match(/ГОСТ/g) || []).length);
console.log("fig", fig.w, fig.h, "cy cm", (figCy / 360000).toFixed(2));
