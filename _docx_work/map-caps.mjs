import fs from "fs";

const xml = fs.readFileSync("_docx_work/extract/live-note/word/document.xml", "utf8");
const rels = fs.readFileSync("_docx_work/extract/live-note/word/_rels/document.xml.rels", "utf8");
const map = {};
for (const m of rels.matchAll(/Id="(rId\d+)"[^>]*Target="([^"]+)"/g)) map[m[1]] = m[2];

const caps = ["Рисунок 2.4", "Рисунок 2.6", "Рисунок 3.6"];
for (const cap of caps) {
  const idx = xml.indexOf(cap);
  const slice = xml.slice(Math.max(0, idx - 15000), idx + 200);
  const ids = [...slice.matchAll(/r:embed="(rId\d+)"/g)].map((m) => m[1]);
  console.log("\n" + cap, "idx", idx);
  for (const id of ids.slice(-4)) console.log(" ", id, map[id]);
}
