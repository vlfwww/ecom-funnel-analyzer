import fs from "fs";
const xml = fs.readFileSync(
  "_docx_work/extract/note-now/word/document.xml",
  "utf8",
);
for (const id of ["rId9", "rId11", "rId14"]) {
  const i = xml.indexOf(`r:embed="${id}"`);
  const back = xml.slice(Math.max(0, i - 1200), i);
  const wp = [...back.matchAll(/wp:extent cx="(\d+)" cy="(\d+)"/g)];
  const fwd = xml.slice(i, i + 900);
  const ax = fwd.match(/<a:xfrm><a:off x="0" y="0"\/><a:ext cx="(\d+)" cy="(\d+)"/);
  console.log(id, "wp", wp.map((m) => m[1] + "x" + m[2]).join(" | "), "xfrm", ax && ax[1] + "x" + ax[2]);
}
