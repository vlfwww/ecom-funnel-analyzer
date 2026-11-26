import fs from "node:fs";
function stat(file) {
  const xml = fs.readFileSync(file, "utf8");
  const count = (re) => (xml.match(re) || []).length;
  return {
    anchor: count(/<wp:anchor/g),
    inline: count(/<wp:inline/g),
    pageBreak: count(/w:type="page"/g),
    pageBreakBefore: count(/w:pageBreakBefore/g),
    keepNext: count(/<w:keepNext\/>/g),
    cantSplit: count(/<w:cantSplit\/>/g),
    tblHeader: count(/<w:tblHeader\/>/g),
    spacingBeforeHuge: [...xml.matchAll(/w:before="(\d+)"/g)].filter((m) => Number(m[1]) > 400).length,
  };
}
const cur = stat("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_cur/word/document.xml");
const bak = stat("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_bak/word/document.xml");
console.log("cur", cur);
console.log("bak", bak);
