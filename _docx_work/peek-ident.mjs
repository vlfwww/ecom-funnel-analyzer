import fs from "fs";
const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note-now2/unzipped/word/document.xml",
  "utf8"
);
const i = xml.indexOf("scoring_jobs");
console.log(xml.slice(i - 280, i + 80));
console.log("---");
const j = xml.indexOf(">ordered<");
console.log("ordered count", xml.split(">ordered<").length - 1);
