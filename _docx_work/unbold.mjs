import fs from "fs";
import { execFileSync } from "child_process";

const xmlPath = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/from-docx.xml";
const docx = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/Пояснительная_записка.docx";
let xml = fs.readFileSync(xmlPath, "utf8");
const needle = "двенадцати таблиц";
const start = xml.lastIndexOf("<w:p ", xml.indexOf(needle));
const end = xml.indexOf("</w:p>", xml.indexOf(needle)) + 6;
const p = xml.slice(start, end);
const open = p.match(/^<w:p\b[^>]*>/)[0];
const pPr = (p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [""])[0];
const text = [...p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");
if (!text.startsWith("3.3.1 ")) throw new Error("unexpected start: " + text.slice(0, 20));
const head = "3.3.1 ";
const rest = text.slice(head.length);
const next = `${open}${pPr}<w:r><w:rPr><w:b/><w:bCs/><w:lang w:eastAsia="ru-RU"/></w:rPr><w:t xml:space="preserve">${head}</w:t></w:r><w:r><w:rPr><w:lang w:eastAsia="ru-RU"/></w:rPr><w:t xml:space="preserve">${rest}</w:t></w:r></w:p>`;
xml = xml.slice(0, start) + next + xml.slice(end);
fs.writeFileSync(xmlPath, xml);
console.log("unbolded", rest.slice(0, 40));

execFileSync(
  "powershell",
  [
    "-NoProfile",
    "-Command",
    [
      "Add-Type -AssemblyName System.IO.Compression.FileSystem",
      "$zip = [System.IO.Compression.ZipFile]::Open($env:DOCX, 'Update')",
      "$old = $zip.Entries | Where-Object { $_.FullName -eq 'word/document.xml' }",
      "$old.Delete()",
      "[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $env:XML, 'word/document.xml') | Out-Null",
      "$zip.Dispose()",
      "Write-Output 'xml replaced'",
    ].join("; "),
  ],
  { env: { ...process.env, DOCX: docx, XML: xmlPath }, stdio: "inherit" }
);
