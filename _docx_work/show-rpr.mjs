import fs from "fs";
const xml = fs.readFileSync("_docx_work/extract/live-note/word/document.xml", "utf8");
const i = xml.indexOf("Верификация. Вход в кабинет");
const pStart = xml.lastIndexOf("<w:p ", i);
const pEnd = xml.indexOf("</w:p>", i) + 6;
const p = xml.slice(pStart, pEnd);
const runs = [...p.matchAll(/<w:r[ >][\s\S]*?<\/w:r>/g)].map((m) => m[0]);
console.log("runs", runs.length);
for (const r of runs) {
  const rPr = (r.match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || ["none"])[0];
  const t = [...r.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join("");
  console.log("---", JSON.stringify(t));
  console.log(rPr);
}
const j = xml.indexOf("Требования к данным. Логическая модель");
const qStart = xml.lastIndexOf("<w:p ", j);
const qEnd = xml.indexOf("</w:p>", j) + 6;
const q = xml.slice(qStart, qEnd);
console.log("\nINTRO PPR", (q.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [""])[0]);
const introRuns = [...q.matchAll(/<w:r[ >][\s\S]*?<\/w:r>/g)];
for (const m of introRuns) {
  const rPr = (m[0].match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || ["none"])[0];
  const t = [...m[0].matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((x) => x[1]).join("");
  console.log(JSON.stringify(t).slice(0, 80), rPr);
}
