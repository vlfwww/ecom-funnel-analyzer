import fs from "fs";
const xml = fs.readFileSync("_docx_work/extract/live-note/word/document.xml", "utf8");
const i = xml.indexOf('r:embed="rId16"');
const start = xml.lastIndexOf("<w:drawing>", i);
const end = xml.indexOf("</w:drawing>", i) + "</w:drawing>".length;
fs.writeFileSync("_docx_work/draw-26.xml", xml.slice(start, end), "utf8");
console.log("len", end - start);
