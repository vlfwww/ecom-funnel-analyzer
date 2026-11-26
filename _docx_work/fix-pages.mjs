import fs from "node:fs";
const p = "_docx_work/note_extract/word/document.xml";
let xml = fs.readFileSync(p, "utf8");
const n = xml.split("108 с.").length - 1;
if (n !== 2) throw new Error("count " + n);
xml = xml.replaceAll("108 с.", "114 с.");
fs.writeFileSync(p, xml);
console.log("updated", n);
