import fs from "fs";

const xmlPath =
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note/word/document.xml";
let xml = fs.readFileSync(xmlPath, "utf8");

function patchPara(xml, needle, fn) {
  const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
  let m;
  let count = 0;
  let out = "";
  let last = 0;
  while ((m = re.exec(xml))) {
    const text = [...m[0].matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)]
      .map((t) => t[1])
      .join("");
    if (text.includes(needle)) {
      count++;
      out += xml.slice(last, m.index) + fn(m[0]);
      last = m.index + m[0].length;
    }
  }
  if (count !== 1) throw new Error(`${needle}: ${count}`);
  out += xml.slice(last);
  return out;
}

xml = patchPara(xml, "Архитектурные паттерны интеграции интеллектуального компонента. Для надежной", (p) =>
  p.replace(/<w:t([^>]*)>3\.1\.2<\/w:t>/, "<w:t$1>3.1.3</w:t>")
);
xml = patchPara(xml, "Взаимодействие компонентов при обработке сессии", (p) =>
  p.replace(/<w:t([^>]*)>3\.1\.3 <\/w:t>/, "<w:t$1>3.1.4 </w:t>")
);

const getter = [
  "    get state() {",
  "      if (openedAt === null) return 'closed';",
  "      if (now() - openedAt >= cooldownMs) return 'half-open';",
  "      return 'open';",
  "    },",
].map((text) => {
  const rpr =
    '<w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US" w:eastAsia="ru-RU"/></w:rPr>';
  const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<w:p w:rsidR="00B749F9" w:rsidRDefault="00B749F9"><w:pPr><w:keepNext/><w:keepLines/></w:pPr><w:r>${rpr}<w:t xml:space="preserve">${esc}</w:t></w:r></w:p>`;
}).join("");

const anchor = "allow() { return this.state !== 'open'; },";
const idx = xml.indexOf(anchor);
if (idx < 0) throw new Error("allow() not found");
const pStart = xml.lastIndexOf("<w:p", idx);
xml = xml.slice(0, pStart) + getter + xml.slice(pStart);

fs.writeFileSync(xmlPath, xml);
console.log("subsection and breaker patched");
