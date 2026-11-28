import fs from "fs";
import { execSync } from "child_process";

const files = [
  "Пояснительная_записка_раздел2.docx",
  "_docx_work/note-sec2.docx",
];
for (const f of files) {
  console.log(f, fs.existsSync(f) ? fs.statSync(f).size : "missing");
}

const zip = "_docx_work/note-sec2.docx";
const out = "_docx_work/extract/packed-check";
fs.mkdirSync(out, { recursive: true });
execSync(
  `powershell -NoProfile -Command "Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory('${zip.replace(/'/g, "''")}', '${out.replace(/'/g, "''")}')"`,
  { stdio: "inherit" },
);
