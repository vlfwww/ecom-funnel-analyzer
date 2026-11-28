import fs from "fs";
import { execFileSync } from "child_process";

const xmlPath = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/document.xml";
const docx = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/Пояснительная_записка.docx";
const png = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/fig36.png";
let xml = fs.readFileSync(xmlPath, "utf8");

if (!xml.includes("История смены статуса заказа")) {
  const row = `<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="2250" w:type="dxa"/></w:tcPr><w:p><w:r><w:rPr><w:i/><w:iCs/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t>order_status_history</w:t></w:r></w:p></w:tc><w:tc><w:tcPr><w:tcW w:w="2600" w:type="dxa"/></w:tcPr><w:p><w:r><w:rPr><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t>История смены статуса заказа</w:t></w:r></w:p></w:tc><w:tc><w:tcPr><w:tcW w:w="4505" w:type="dxa"/></w:tcPr><w:p><w:r><w:rPr><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t xml:space="preserve">id (PK); order_id (FK, CASCADE); status; changed_by (FK на users, SET NULL); changed_at</w:t></w:r></w:p></w:tc></w:tr>`;
  const markerAt = xml.indexOf("Позиции заказа");
  if (markerAt < 0) throw new Error("marker missing");
  const trEnd = xml.indexOf("</w:tr>", markerAt);
  xml = xml.slice(0, trEnd + 7) + row + xml.slice(trEnd + 7);
  fs.writeFileSync(xmlPath, xml);
  console.log("row inserted");
} else {
  console.log("row exists");
}

const backup = "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/note-before-data-model.docx";
if (!fs.existsSync(backup)) fs.copyFileSync(docx, backup);

execFileSync(
  "powershell",
  [
    "-NoProfile",
    "-Command",
    [
      "Add-Type -AssemblyName System.IO.Compression.FileSystem",
      "$zip = [System.IO.Compression.ZipFile]::Open($env:DOCX, 'Update')",
      "foreach ($pair in @(@('word/document.xml',$env:XML), @('word/media/image15.png',$env:PNG))) {",
      "  $name = $pair[0]; $src = $pair[1]",
      "  $old = $zip.Entries | Where-Object { $_.FullName -eq $name }",
      "  if (-not $old) { throw \"missing $name\" }",
      "  $old.Delete()",
      "  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $src, $name) | Out-Null",
      "}",
      "$zip.Dispose()",
      "Write-Output 'docx updated'",
    ].join("; "),
  ],
  {
    env: { ...process.env, DOCX: docx, XML: xmlPath, PNG: png },
    stdio: "inherit",
  }
);
