import fs from "fs";

const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);

function textOf(s) {
  return [...s.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");
}

const oldRe =
  /Сгенерировать|URL-адреса|Friction Score|виртуальн|JSON-массив|Скролл|Excel|Сформировать|Создать пользователя|системных логов|потребления памяти|перемотк|цветной слой/;

let removed = 0;
const next = xml.replace(/<w:tc[\s>][\s\S]*?<\/w:tc>/g, (cell) => {
  const paras = [...cell.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)];
  if (paras.length < 2) return cell;
  const first = textOf(paras[0][0]);
  if (!first.startsWith("1. ")) return cell;
  const rest = paras.slice(1).map((p) => textOf(p[0])).join("\n");
  if (!oldRe.test(rest)) return cell;
  removed++;
  const keep = cell.slice(0, paras[1].index);
  const after = cell.slice(paras[paras.length - 1].index + paras[paras.length - 1][0].length);
  return keep + after;
});

console.log("cells cleaned", removed, "delta", xml.length - next.length);
fs.writeFileSync("_docx_work/extract/note-now/word/document.xml", next);
