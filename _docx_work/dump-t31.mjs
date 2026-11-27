import fs from "node:fs";

function blocks(file) {
  const xml = fs.readFileSync(file, "utf8");
  const re = /<w:p[ >][\s\S]*?<\/w:p>|<w:tbl[ >][\s\S]*?<\/w:tbl>/g;
  const out = [];
  let m;
  while ((m = re.exec(xml))) {
    const raw = m[0];
    const kind = raw.startsWith("<w:tbl") ? "TBL" : "P";
    const text = [...raw.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)]
      .map((x) => x[1])
      .join("")
      .replace(/\s+/g, " ")
      .trim();
    const rows = kind === "TBL" ? (raw.match(/<w:tr[ >]/g) || []).length : 0;
    const keep = raw.includes("keepNext");
    const br = (raw.match(/w:type="page"/g) || []).length;
    out.push({ kind, text, rows, keep, br, raw });
  }
  return out;
}

function show(file, needle) {
  const list = blocks(file);
  const i = list.findIndex((b) => b.text.includes(needle) && b.text.startsWith("Таблица"));
  console.log("\n==", file.split("/").pop(), needle, "at", i);
  for (let j = i - 1; j <= i + 6 && j < list.length; j++) {
    const b = list[j];
    console.log(
      j,
      b.kind,
      "rows=" + b.rows,
      b.keep ? "KEEP" : "",
      b.br ? "BR" : "",
      b.text.slice(0, 110)
    );
  }
  const tbl = list[i + 1];
  if (tbl && tbl.kind === "TBL") {
    const heads = [...tbl.raw.matchAll(/<w:tr[\s\S]*?<\/w:tr>/g)].map((row) =>
      [...row[0].matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)]
        .map((x) => x[1])
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 90)
    );
    heads.forEach((h, n) => console.log("   r" + n, h));
  }
}

const before = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/before-document.xml";
const live = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-document.xml";
show(before, "Таблица 3.1");
show(live, "Таблица 3.1");
show(before, "Таблица 3.2");
show(live, "Таблица 3.7");
