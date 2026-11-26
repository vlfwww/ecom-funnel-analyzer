import fs from "node:fs";

const pages = {
  62: "5",
  63: "6",
  64: "6",
  65: "8",
  66: "10",
  67: "14",
  68: "19",
  69: "22",
  70: "22",
  71: "25",
  72: "29",
  73: "38",
  74: "45",
  75: "45",
  76: "49",
  77: "50",
  78: "53",
  79: "55",
  80: "69",
  81: "70",
  82: "74",
  83: "76",
  84: "76",
  85: "80",
  86: "85",
  87: "88",
  88: "91",
  89: "91",
  90: "95",
  91: "106",
  92: "106",
  93: "106",
  94: "107",
  95: "108",
  96: "109",
  97: "110",
  98: "112",
  99: "113",
  100: "114",
};

const p = "_docx_work/note_extract/word/document.xml";
let xml = fs.readFileSync(p, "utf8");
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let m;
let i = 0;
const edits = [];
while ((m = re.exec(xml))) {
  if (pages[i]) {
    const runs = [...m[0].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)];
    const last = runs[runs.length - 1];
    if (!last || !/^\d+$/.test(last[1])) throw new Error(`para ${i} last is ${last && last[1]}`);
    const abs = m.index + last.index;
    edits.push({ abs, from: last[0], to: last[0].replace(last[1], pages[i]), old: last[1], next: pages[i] });
  }
  i++;
}
edits.sort((a, b) => b.abs - a.abs);
for (const e of edits) {
  xml = xml.slice(0, e.abs) + e.to + xml.slice(e.abs + e.from.length);
  console.log(e.old, "->", e.next);
}
fs.writeFileSync(p, xml);
console.log("toc updated", edits.length);
