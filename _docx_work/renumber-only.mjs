import fs from "fs";
import { execFileSync } from "child_process";

const orig = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/orig-document.xml",
  "utf8"
);

function transformText(text) {
  let t = text;
  t = t.replace(
    "Как следует из рисунка 3.6, при недоступности",
    "Как следует из рисунка 3.14, при недоступности"
  );
  t = t.replace(/(Рисунок|рисунке|рисунка|рисунку|рисунком) 3\.(\d+)/g, (m, word, num) => {
    const n = Number(num);
    if (n >= 1 && n <= 14) return `${word} 3.${n + 3}`;
    return m;
  });
  t = t.replace(
    "Рисунок 3.4 – Архитектура программного средства",
    "Рисунок 3.4 – Размещение компонентов по физическим узлам"
  );
  t = t.replace("3.1.3 Взаимодействие компонентов", "3.1.4 Взаимодействие компонентов");
  t = t.replace("3.1.2 Архитектурные паттерны", "3.1.3 Архитектурные паттерны");
  t = t.replace(
    "определяется архитектура и размещение компонентов",
    "определяется архитектура в нотации C4 и размещение компонентов"
  );
  return t;
}

const changed = orig.replace(/<w:t([^>]*)>([\s\S]*?)<\/w:t>/g, (full, attrs, text) => {
  const next = transformText(text);
  return `<w:t${attrs}>${next}</w:t>`;
});
const out = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/renumber-only.xml";
fs.writeFileSync(out, changed);
console.log("wrote", changed.length, "delta", changed.length - orig.length);

// show a sample of replacements
let n = 0;
const re = /<w:t([^>]*)>([\s\S]*?)<\/w:t>/g;
let a, b;
const ra = orig.match(/<w:t[^>]*>[\s\S]*?<\/w:t>/g);
const rb = changed.match(/<w:t[^>]*>[\s\S]*?<\/w:t>/g);
console.log("wt counts", ra.length, rb.length);
for (let i = 0; i < ra.length; i++) {
  if (ra[i] !== rb[i]) {
    n++;
    if (n <= 8) console.log("DIFF", ra[i].slice(0, 180), "=>", rb[i].slice(0, 180));
  }
}
console.log("diff nodes", n);
