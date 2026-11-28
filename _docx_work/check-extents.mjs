import fs from "fs";

const s = fs.readFileSync(
  "_docx_work/extract/note-now/word/media/image6.svg",
  "utf8",
);
for (const w of ["CatBoost", "нейросет", "отказ", "отток"]) {
  console.log(w, s.includes(w));
}

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);
const rels = fs.readFileSync(
  "_docx_work/extract/note-now/word/_rels/document.xml.rels",
  "utf8",
);
const ids = [...rels.matchAll(/Id="(rId\d+)"[^>]*Target="media\/(image[^"]+)"/g)].map(
  (m) => [m[1], m[2]],
);
for (const name of ["image2.svg", "image4.svg", "image6.svg", "image7.png"]) {
  const hit = ids.find((x) => x[1] === name);
  const id = hit ? hit[0] : "";
  const i = xml.indexOf(`r:embed="${id}"`);
  const slice = xml.slice(Math.max(0, i - 500), i + 40);
  const ext = slice.match(/wp:extent cx="(\d+)" cy="(\d+)"/);
  console.log(name, id, ext ? `${ext[1]} x ${ext[2]}` : "no extent");
}
