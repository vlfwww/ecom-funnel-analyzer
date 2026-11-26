import fs from "node:fs";

const xml = fs.readFileSync(process.argv[2], "utf8");
const target = Number(process.argv[3]);
const re = /<w:p[ >][\s\S]*?<\/w:p>/g;
let m;
let i = 0;
while ((m = re.exec(xml))) {
  if (i === target) {
    fs.writeFileSync(process.argv[4], m[0], "utf8");
    console.log("len", m[0].length);
    break;
  }
  i++;
}
