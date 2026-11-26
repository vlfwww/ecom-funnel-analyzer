import fs from "node:fs";

function paras(file) {
  const xml = fs.readFileSync(file, "utf8");
  const re = /<w:p[ >][\s\S]*?<\/w:p>|<w:tbl[ >][\s\S]*?<\/w:tbl>/g;
  const out = [];
  let m;
  while ((m = re.exec(xml))) {
    const block = m[0];
    const kind = block.startsWith("<w:tbl") ? "TBL" : "P";
    const text = [...block.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join("");
    const br = (block.match(/w:type="page"/g) || []).length;
    const spacing = block.match(/w:spacing[^/]*\/>/g) || [];
    out.push({ kind, text: text.replace(/\s+/g, " ").trim(), br, spacing: spacing.join(" ") });
  }
  return out;
}

const cur = paras("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_cur/word/document.xml");
const bak = paras("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/_cmp_bak/word/document.xml");

function until(list, stop) {
  const i = list.findIndex((p) => p.text.startsWith(stop));
  return i < 0 ? list : list.slice(0, i);
}
const c1 = until(cur, "5 РУКОВОДСТВО");
const b1 = until(bak, "5 РУКОВОДСТВО");
const lines = [];
lines.push(`cur blocks to sec5 ${c1.length} bak ${b1.length} total cur ${cur.length} bak ${bak.length}`);

// Align by text
let i = 0;
let j = 0;
const diffs = [];
while (i < c1.length && j < b1.length && diffs.length < 80) {
  if (c1[i].text === b1[j].text && c1[i].kind === b1[j].kind && c1[i].br === b1[j].br) {
    i++;
    j++;
    continue;
  }
  // look ahead
  let foundC = -1;
  let foundB = -1;
  for (let k = 1; k <= 6; k++) {
    if (foundB < 0 && j + k < b1.length && c1[i].text === b1[j + k].text && c1[i].text) foundB = k;
    if (foundC < 0 && i + k < c1.length && b1[j].text === c1[i + k].text && b1[j].text) foundC = k;
  }
  diffs.push(
    `C${i} [${c1[i].kind}${c1[i].br ? " BR" : ""}] ${c1[i].text.slice(0, 110)} || B${j} [${b1[j].kind}${b1[j].br ? " BR" : ""}] ${b1[j].text.slice(0, 110)} | lookC ${foundC} lookB ${foundB}`,
  );
  if (foundC && !foundB) i += foundC;
  else if (foundB && !foundC) j += foundB;
  else {
    i++;
    j++;
  }
}
lines.push("--- DIFFS ---");
lines.push(...diffs);

function cont(list, label) {
  lines.push("--- CONT " + label + " ---");
  list.forEach((p, idx) => {
    if (!p.text.startsWith("Продолжение таблицы")) return;
    const prev = list[idx - 1];
    const next = list[idx + 1];
    lines.push(
      `${idx} br=${p.br} prev=[${prev?.kind}${prev?.br ? " BR" : ""}] ${prev?.text.slice(0, 60)} || next=[${next?.kind}] ${next?.text.slice(0, 60)}`,
    );
  });
}
cont(c1, "CUR");
cont(b1, "BAK");

// page breaks
function breaks(list, label) {
  lines.push("--- BREAKS " + label + " ---");
  list.forEach((p, idx) => {
    if (!p.br) return;
    lines.push(`${idx} ${p.text.slice(0, 100)}`);
  });
}
breaks(c1, "CUR");
breaks(b1, "BAK");

fs.writeFileSync("D:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/struct-diff.txt", lines.join("\n"), "utf8");
console.log(lines.slice(0, 8).join("\n"));
console.log("diffs", diffs.length);
