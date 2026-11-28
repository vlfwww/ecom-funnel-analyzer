import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-note/word/document.xml",
  "utf8",
);
const rels = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-note/word/_rels/document.xml.rels",
  "utf8",
);
const relMap = {};
for (const m of rels.matchAll(/Id="([^"]+)"[^>]*Target="([^"]+)"/g)) relMap[m[1]] = m[2];

const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let i = 0;
let m;
const paras = [];
while ((m = re.exec(xml))) {
  const p = m[0];
  const texts = [...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((t) =>
    t[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"),
  );
  const text = texts.join("");
  const blips = [...p.matchAll(/r:embed="([^"]+)"/g)].map((b) => relMap[b[1]] || b[1]);
  const extents = [...p.matchAll(/cx="(\d+)" cy="(\d+)"/g)].map((e) => `${e[1]}x${e[2]}`);
  paras.push({ i, text, blips, extents });
  i++;
}

const out = [];
for (let k = 0; k < paras.length; k++) {
  const p = paras[k];
  if (p.blips.length || /Рисунок [23]\./.test(p.text)) {
    const prev = paras[k - 1];
    const next = paras[k + 1];
    out.push(
      [
        String(p.i).padStart(4, "0"),
        p.blips.join(",") || "-",
        (p.extents[0] || "-").padEnd(18),
        p.text.slice(0, 90) || `(img) next: ${(next?.text || "").slice(0, 70)}`,
      ].join("\t"),
    );
  }
}
fs.writeFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/live-figs.txt",
  out.join("\n"),
  "utf8",
);
console.log("paras", paras.length, "hits", out.length);
