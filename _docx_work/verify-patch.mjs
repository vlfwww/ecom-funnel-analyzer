import fs from "fs";
const xml = fs.readFileSync("_docx_work/extract/live-note/word/document.xml", "utf8");
const checks = [
  "двенадцать сущностей, по одной",
  "Пользователь – учетная запись",
  "Тепловая карта – слой взаимодействий",
  "Структура или тип данных",
  "Признаки сессии",
  "Задание скоринга",
  "Полное обозначение, роль и контакты",
  "2.4.6 Верификация. Проверка охватывает",
  "Противоречий между ролями",
  "имена двенадцати сущностей",
];
for (const c of checks) console.log(xml.includes(c) ? "OK" : "MISSING", c);

const olds = [
  "Сущности магазина – товар",
  "Пример значения",
  "Структура / тип данных",
  "На рисунке 2.6 пользователь связан",
  "Вход в кабинет и в витрину подтверждается токеном JWT, пароль сверяется с хешем bcrypt. Пакет",
];
for (const c of olds) console.log(xml.includes(c) ? "STILL" : "gone", c);

const i = xml.indexOf("2.4.6 Верификация. Проверка");
const pStart = xml.lastIndexOf("<w:p ", i);
const p = xml.slice(pStart, xml.indexOf("</w:p>", i) + 6);
console.log("ver bold", p.includes("<w:b/>"), "italic jwt", p.includes(">JWT<"));
console.log("uc extent untouched", xml.includes('cx="5940425" cy="6515904"'));
console.log("logic extent", xml.includes('cx="5940425" cy="6396634"'));

const tbls = (xml.match(/<w:tbl>/g) || []).length;
const tblsEnd = (xml.match(/<\/w:tbl>/g) || []).length;
const ps = (xml.match(/<w:p[ >]/g) || []).length;
const psEnd = (xml.match(/<\/w:p>/g) || []).length;
console.log("tbl", tbls, tblsEnd, "p", ps, psEnd);
