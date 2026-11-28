import fs from "fs";

const xml = fs.readFileSync("_docx_work/extract/live-note/word/document.xml", "utf8");
for (const id of ["rId14", "rId16"]) {
  const i = xml.indexOf(`r:embed="${id}"`);
  const slice = xml.slice(i - 2200, i + 500);
  const ext = [...slice.matchAll(/<wp:extent[^/]*\/>/g)].map((m) => m[0]);
  const name = [...slice.matchAll(/<wp:docPr[^/]*\/>/g)].map((m) => m[0]);
  console.log("\n", id, "at", i);
  console.log(ext.join("\n"));
  console.log(name.join("\n"));
}

function dumpAround(needle, file, before, after) {
  const i = xml.indexOf(needle);
  fs.writeFileSync(file, xml.slice(i - before, i + after), "utf8");
  console.log(needle, i, "->", file);
}

dumpAround("Рисунок 2.6", "_docx_work/snip-fig26.xml", 2500, 2500);
dumpAround("2.4.6 Верификация", "_docx_work/snip-246.xml", 800, 2200);
dumpAround("Таблица 2.8", "_docx_work/snip-dict.xml", 400, 3500);
