import fs from "node:fs";
import path from "node:path";

const root = "D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work";

function pngSize(file) {
  if (!fs.existsSync(file)) return null;
  const b = fs.readFileSync(file);
  if (b.length < 24 || b.toString("ascii", 1, 4) !== "PNG") return { bytes: b.length, kind: b.slice(0, 4).toString("hex") };
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), bytes: b.length };
}

function analyze(dir) {
  const xml = fs.readFileSync(path.join(dir, "word/document.xml"), "utf8");
  const rels = fs.readFileSync(path.join(dir, "word/_rels/document.xml.rels"), "utf8");
  const relMap = {};
  for (const m of rels.matchAll(/Id="(rId\d+)"[^>]*Target="([^"]+)"/g)) relMap[m[1]] = m[2];
  const drawings = [];
  const re = /<w:drawing>[\s\S]*?<\/w:drawing>/g;
  let m;
  while ((m = re.exec(xml))) {
    const d = m[0];
    const ext = d.match(/<wp:extent cx="(\d+)" cy="(\d+)"/);
    const rid = d.match(/r:embed="(rId\d+)"/);
    const before = xml.slice(Math.max(0, m.index - 800), m.index);
    const after = xml.slice(m.index + d.length, m.index + d.length + 600);
    const text = (s) => [...s.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("");
    drawings.push({
      cx: ext ? Number(ext[1]) : 0,
      cy: ext ? Number(ext[2]) : 0,
      rid: rid ? rid[1] : "",
      target: rid ? relMap[rid[1]] : "",
      before: text(before).slice(-80),
      after: text(after).slice(0, 90),
    });
  }
  return { xml, drawings, relMap };
}

function cm(emu) {
  return (emu / 360000).toFixed(2);
}

const cur = analyze(path.join(root, "_cmp_cur"));
const bak = analyze(path.join(root, "_cmp_bak"));
const lines = [];
lines.push(`cur drawings ${cur.drawings.length} bak ${bak.drawings.length}`);
lines.push("--- CURRENT ---");
for (const [i, d] of cur.drawings.entries()) {
  const file = path.join(root, "_cmp_cur/word", d.target);
  const sz = pngSize(file);
  const aspect = sz && sz.w ? (sz.w / sz.h).toFixed(3) : "?";
  const shown = d.cy ? (d.cx / d.cy).toFixed(3) : "?";
  const mismatch = sz && sz.w && Math.abs(d.cx / d.cy - sz.w / sz.h) > 0.02 ? " STRETCH" : "";
  lines.push(
    `${i} ${d.target} ${cm(d.cx)}x${cm(d.cy)}cm file ${sz ? `${sz.w}x${sz.h}` : "?"} aspect file ${aspect} shown ${shown}${mismatch} | ${d.after.replace(/\s+/g, " ")}`,
  );
}
lines.push("--- BACKUP ---");
for (const [i, d] of bak.drawings.entries()) {
  const file = path.join(root, "_cmp_bak/word", d.target);
  const sz = pngSize(file);
  const aspect = sz && sz.w ? (sz.w / sz.h).toFixed(3) : "?";
  const shown = d.cy ? (d.cx / d.cy).toFixed(3) : "?";
  const mismatch = sz && sz.w && Math.abs(d.cx / d.cy - sz.w / sz.h) > 0.02 ? " STRETCH" : "";
  lines.push(
    `${i} ${d.target} ${cm(d.cx)}x${cm(d.cy)}cm file ${sz ? `${sz.w}x${sz.h}` : "?"} aspect file ${aspect} shown ${shown}${mismatch} | ${d.after.replace(/\s+/g, " ")}`,
  );
}

// bibliography snippets
function bib(xml) {
  const i = xml.indexOf("СПИСОК ИСПОЛЬЗОВАННЫХ");
  return xml.slice(i, i + 8000);
}
fs.writeFileSync(path.join(root, "draw-cmp.txt"), lines.join("\n"), "utf8");
console.log(lines.slice(0, 5).join("\n"));
console.log("wrote", lines.length);
