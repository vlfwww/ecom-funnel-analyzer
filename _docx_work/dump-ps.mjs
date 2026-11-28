import fs from "fs";

const xml = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/note-now2/unzipped/word/document.xml",
  "utf8"
);
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let i = 0;
let m;
const want = new Set([2198, 2199, 2200, 2202, 2228, 2229]);
while ((m = re.exec(xml))) {
  if (want.has(i)) {
    fs.writeFileSync(
      `d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/p${i}.xml`,
      m[0]
    );
    console.log(i, m[0].length);
  }
  i++;
}
