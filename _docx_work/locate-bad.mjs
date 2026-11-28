import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);

function all(s) {
  const out = [];
  let from = 0;
  while (true) {
    const i = xml.indexOf(s, from);
    if (i < 0) break;
    out.push(i);
    from = i + s.length;
  }
  return out;
}
for (const s of [
  "Таблица 2.5",
  "UC-1 Зарегистрироваться",
  "Сгенерировать трекер",
  "2 ИССЛЕДОВАНИЕ",
  "Основной поток действий",
]) {
  console.log(s, all(s).join(","));
}
