import fs from "fs";

const files = process.argv.slice(2);
const re = /\((?:\\.|[^\\)]){1,240}\)/g;

for (const f of files) {
  const buf = fs.readFileSync(f);
  const s = buf.toString("latin1");
  const texts = [];
  let m;
  while ((m = re.exec(s))) {
    let t = m[0].slice(1, -1);
    t = t
      .replace(/\\n/g, " ")
      .replace(/\\r/g, "")
      .replace(/\\t/g, " ")
      .replace(/\\\(/g, "(")
      .replace(/\\\)/g, ")")
      .replace(/\\\\/g, "\\");
    if (/[A-Za-z\u0400-\u04FF]/.test(t) && t.trim().length > 1) texts.push(t.trim());
  }
  console.log("\n===== " + f + " size=" + buf.length + " texts=" + texts.length + " =====");
  console.log(texts.slice(0, 120).join("\n"));
}
