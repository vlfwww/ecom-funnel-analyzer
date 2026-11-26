import fs from "node:fs";

function blocks(file) {
  const xml = fs.readFileSync(file, "utf8");
  const re = /<w:p[ >][\s\S]*?<\/w:p>|<w:tbl[ >][\s\S]*?<\/w:tbl>/g;
  const out = [];
  let m;
  while ((m = re.exec(xml))) {
    const kind = m[0].startsWith("<w:tbl") ? "TBL" : "P";
    const text = [...m[0].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("").replace(/\s+/g, " ").trim();
    const rows = kind === "TBL" ? (m[0].match(/<w:tr[ >]/g) || []).length : 0;
    out.push({ kind, text: text.slice(0, 110), rows });
  }
  return out;
}

function show(list, needle) {
  const hits = [];
  list.forEach((b, i) => {
    if (b.text.includes(needle)) hits.push(i);
  });
  console.log("\n==", needle, hits.join(","));
  for (const i of hits) {
    for (let j = Math.max(0, i - 2); j <= Math.min(list.length - 1, i + 3); j++) {
      const b = list[j];
      console.log(`${j === i ? ">" : " "} ${j} ${b.kind}${b.rows ? " r" + b.rows : ""} ${b.text}`);
    }
    console.log("---");
  }
}

const cur = blocks("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_cur/word/document.xml");
const bak = blocks("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_bak/word/document.xml");
console.log("blocks", cur.length, bak.length);
show(bak, "Продолжение таблицы 3.9");
show(cur, "Таблица 3.9");
show(cur, "Таблица 3.10");
show(cur, "Продолжение таблицы 4.6");
show(bak, "Таблица 4.6");
show(cur, "Таблица 4.6");
