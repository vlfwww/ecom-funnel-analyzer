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
    out.push({ kind, text, rows, xml: m[0] });
  }
  return out;
}

function groups(list) {
  const g = [];
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (b.kind !== "P") continue;
    if (!/^Таблица \d/.test(b.text) && !/^Продолжение таблицы/.test(b.text)) continue;
    const parts = [];
    let j = i + 1;
    while (j < list.length) {
      const n = list[j];
      if (n.kind === "TBL") {
        parts.push(n.rows);
        j++;
        continue;
      }
      if (!n.text) {
        j++;
        continue;
      }
      if (/^Продолжение таблицы/.test(n.text)) {
        parts.push(n.text);
        j++;
        continue;
      }
      break;
    }
    g.push(`${b.text} => ${parts.join(" | ")}`);
  }
  return g;
}

const cur = groups(blocks("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_cur/word/document.xml"));
const bak = groups(blocks("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_bak/word/document.xml"));
const max = Math.max(cur.length, bak.length);
for (let i = 0; i < max; i++) {
  const mark = cur[i] === bak[i] ? " " : "!";
  if (mark === "!" || (cur[i] || "").includes("3.9") || (cur[i] || "").includes("4.6")) {
    console.log(mark, i);
    console.log("  C", cur[i]);
    console.log("  B", bak[i]);
  }
}
console.log("counts", cur.length, bak.length);
