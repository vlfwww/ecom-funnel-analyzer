import fs from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const root = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer";
const docx = path.join(root, "Пояснительная_записка.docx");
const out = path.join(root, "_docx_work/extract/live");
fs.mkdirSync(out, { recursive: true });
const zip = path.join(root, "_docx_work/extract/live.zip");
fs.copyFileSync(docx, zip);
execFileSync("powershell", [
  "-NoProfile",
  "-Command",
  `Expand-Archive -LiteralPath '${zip}' -DestinationPath '${out}' -Force`,
], { stdio: "inherit" });

const xml = fs.readFileSync(path.join(out, "word/document.xml"), "utf8");
const idx = xml.indexOf("Рисунок 3.13");
console.log("idx", idx);
const slice = xml.slice(Math.max(0, idx - 8000), idx + 400);
const ids = [...slice.matchAll(/r:embed="(rId\d+)"/g)].map((m) => m[1]);
console.log("embeds near caption", ids);
const rels = fs.readFileSync(path.join(out, "word/_rels/document.xml.rels"), "utf8");
for (const id of ids) {
  const m = rels.match(new RegExp(`Id="${id}"[^>]*Target="([^"]+)"`));
  console.log(id, m && m[1]);
}
