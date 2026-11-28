import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);

function textOf(s) {
  return [...s.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");
}

const needle = "Адрес и пароль";
const i = xml.indexOf(needle);
console.log("idx", i);
const start = xml.lastIndexOf("<w:p ", i);
const end = xml.indexOf("</w:p>", i) + 6;
const p = xml.slice(start, end);
fs.writeFileSync("_docx_work/fr-bullet.xml", p, "utf8");
console.log("len", p.length, "num", p.includes("numPr"), "text", textOf(p));

const k = xml.lastIndexOf("UC-15");
console.log("last UC-15", k, textOf(xml.slice(k - 500, k + 800)).slice(0, 700));

const markers = [
  "Сгенерировать трекер",
  "виртуальный DOM",
  "PDF или Excel",
  "Создать пользователя",
  "системных логов",
  "Friction Score",
];
for (const m of markers) {
  let n = 0;
  let from = 0;
  while (true) {
    const at = xml.indexOf(m, from);
    if (at < 0) break;
    n++;
    from = at + m.length;
  }
  console.log(n, m);
}
