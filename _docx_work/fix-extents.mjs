import fs from "fs";

const path = "_docx_work/extract/note-now/word/document.xml";
let xml = fs.readFileSync(path, "utf8");

function replaceNear(id, cx, cy) {
  const token = `r:embed="${id}"`;
  const i = xml.indexOf(token);
  if (i < 0) throw new Error("missing " + id);
  const backFrom = Math.max(0, i - 1800);
  const back = xml.slice(backFrom, i);
  const re = /wp:extent cx="\d+" cy="\d+"\/>/g;
  let m;
  let last = null;
  while ((m = re.exec(back))) last = m;
  if (!last) throw new Error("no wp:extent for " + id);
  const wpStart = backFrom + last.index;
  const wpNew = `wp:extent cx="${cx}" cy="${cy}"/>`;
  xml = xml.slice(0, wpStart) + wpNew + xml.slice(wpStart + last[0].length);

  const j = xml.indexOf(token);
  const fwd = xml.slice(j, j + 1400);
  const ax = fwd.match(/<a:xfrm><a:off x="0" y="0"\/><a:ext cx="\d+" cy="\d+"\/>/);
  if (!ax) throw new Error("no xfrm for " + id);
  const axStart = j + ax.index;
  const axNew = `<a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/>`;
  xml = xml.slice(0, axStart) + axNew + xml.slice(axStart + ax[0].length);
}

const bpmnW = 5940425;
replaceNear("rId9", bpmnW, Math.round((bpmnW * 360) / 860));
replaceNear("rId11", bpmnW, Math.round((bpmnW * 520) / 860));
replaceNear("rId14", bpmnW, Math.round((bpmnW * 1404) / 1280));

fs.writeFileSync(path, xml);
console.log("extents", {
  asIs: Math.round((bpmnW * 360) / 860),
  toBe: Math.round((bpmnW * 520) / 860),
  uc: Math.round((bpmnW * 1404) / 1280),
});
