import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);
const start = xml.lastIndexOf("2 ИССЛЕДОВАНИЕ");
const end = xml.indexOf("3 ПРОЕКТИРОВАНИЕ", start);
const chunk = xml.slice(start, end);
const paras = [...chunk.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map((m) =>
  [...m[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join(""),
);
const lines = paras.filter((p) => /UC-|Основной|Сгенерир|Friction|виртуаль|Excel|пользователя|логов|FR-/.test(p));
fs.writeFileSync("_docx_work/last-sec-uc.txt", lines.join("\n"), "utf8");
console.log("lines", lines.length);
