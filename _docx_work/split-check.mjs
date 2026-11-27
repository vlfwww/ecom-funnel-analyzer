import fs from "fs";
const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note/word/document.xml",
  "utf8"
);
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let m;
while ((m = re.exec(xml))) {
  const text = [...m[0].matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((t) => t[1]).join("");
  if (text.includes("Архитектурные паттерны") || text.startsWith("3.1.3 Взаимодействие") || text.includes("3.1.3 Взаимодействие")) {
    const parts = [...m[0].matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((t) => t[1]);
    console.log("---");
    console.log(parts.map((p, i) => i + ":" + JSON.stringify(p.slice(0, 80))).join("\n"));
  }
}
