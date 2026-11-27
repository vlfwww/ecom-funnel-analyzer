import fs from "node:fs";
import { execFileSync } from "node:child_process";

function xmlOf(docx, out) {
  execFileSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      `$z=[System.IO.Compression.ZipFile]::OpenRead('${docx}'); $e=$z.GetEntry('word/document.xml'); $fs=[System.IO.File]::Create('${out}'); $e.Open().CopyTo($fs); $fs.Close(); $z.Dispose()`,
    ],
    { stdio: "inherit" }
  );
}

// live already extracted. extract final next to it via node zlib? use existing live and extract final in this process
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";

// Use the already extracted live file and extract final with powershell done separately.
console.log("skip");
