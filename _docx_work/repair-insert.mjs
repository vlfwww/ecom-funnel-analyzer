import fs from "fs";

const path = "_docx_work/extract/note-now/word/document.xml";
let xml = fs.readFileSync(path, "utf8");

const token = '<w:t xml:space="preserve">';
const start = xml.indexOf(token + '<w:p w14:paraId="15F9031B"');
if (start < 0) throw new Error("split heading not found");
const end = xml.indexOf("</w:tbl>2.4 Анализ требований", start);
if (end < 0) throw new Error("table end not found");
const blob = xml.slice(start + token.length, end + "</w:tbl>".length);
const contAt = blob.lastIndexOf("Продолжение таблицы 2.5");
const pAt = blob.lastIndexOf("<w:p ", contAt);
const keep = blob.slice(pAt);
if (!keep.startsWith("<w:p ")) throw new Error("keep is not a paragraph");
if (!keep.endsWith("</w:tbl>")) throw new Error("keep does not end with table");
for (const id of ["UC-9", "UC-10", "UC-11", "UC-12", "UC-13", "UC-14", "UC-15"]) {
  if (!keep.includes(id)) throw new Error("missing " + id);
}
if (keep.includes("2.4 Анализ")) throw new Error("keep includes the heading");
if (keep.length > 150000) throw new Error("keep too large " + keep.length);

xml = xml.slice(0, start + token.length) + xml.slice(end + "</w:tbl>".length);
const tPos = xml.indexOf(token + "2.4 Анализ требований");
if (tPos < 0) throw new Error("heading text was not restored");
const pPos = xml.lastIndexOf("<w:p ", tPos);
xml = xml.slice(0, pPos) + keep + xml.slice(pPos);

fs.writeFileSync(path, xml);
console.log("removed blob", blob.length, "kept", keep.length, "xml", xml.length);

const re = /<w:t(?:\s[^>]*)?>|<\/w:t>/g;
let m;
let depth = 0;
let min = 0;
while ((m = re.exec(xml))) {
  depth += m[0] === "</w:t>" ? -1 : 1;
  if (depth < min) min = depth;
}
console.log("w:t depth end", depth, "min", min);
