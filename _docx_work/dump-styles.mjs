import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note/word/document.xml",
  "utf8"
);

function decode(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}

const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let i = 0;
let m;
const want = [];
while ((m = re.exec(xml))) {
  const p = m[0];
  const text = [...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)]
    .map((t) => decode(t[1]))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  if (
    /Рисунок 3\.1 –/.test(text) ||
    text.startsWith("3.1.1 Принципы") ||
    text.startsWith("export class") ||
    text.startsWith("Листинг") ||
    /Фрагменты исполняемых модульных/.test(text) ||
    text.startsWith("const ") ||
    /function detectRage/.test(text) ||
    text.startsWith("Как видно из рисунка 3.1")
  ) {
    const style = (p.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] || "(none)";
    const jc = (p.match(/<w:jc w:val="([^"]+)"/) || [])[1] || "";
    const fonts = [...p.matchAll(/w:ascii="([^"]+)"/g)].map((x) => x[1]);
    const sz = [...p.matchAll(/<w:sz w:val="([^"]+)"/g)].map((x) => x[1]);
    want.push({ i, style, jc, fonts: [...new Set(fonts)].join(","), sz: [...new Set(sz)].join(","), text: text.slice(0, 140), len: p.length, hasDraw: p.includes("<w:drawing") || p.includes("<w:pict") });
  }
  i++;
}
console.log(want.map((w) => JSON.stringify(w)).join("\n"));
