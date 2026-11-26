import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const root = path.resolve("D:/ucheba/4 курс/КП/ecom-funnel-analyzer");
const src = path.join(root, "Пояснительная_записка_3_опроцентовка.docx");
const dest = path.join(root, "_docx_work", "note_extract");
const refSrc = "D:/ucheba/3 курс/6 сем/КП/Реферат.docx";
const refDest = path.join(root, "_docx_work", "referat_extract");

function unzip(zip, out) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const copy = path.join(out, "_src.zip");
  fs.copyFileSync(zip, copy);
  execSync(
    `powershell -NoProfile -Command "Expand-Archive -LiteralPath '${copy.replace(/'/g, "''")}' -DestinationPath '${out.replace(/'/g, "''")}' -Force"`,
    { stdio: "inherit" }
  );
}

unzip(src, dest);
if (fs.existsSync(refSrc)) unzip(refSrc, refDest);
else console.log("REF MISSING", refSrc);

const media = path.join(dest, "word", "media");
if (fs.existsSync(media)) {
  const files = fs.readdirSync(media);
  console.log("NOTE MEDIA", files.length);
  for (const f of files) {
    const st = fs.statSync(path.join(media, f));
    console.log(f, st.size);
  }
}
