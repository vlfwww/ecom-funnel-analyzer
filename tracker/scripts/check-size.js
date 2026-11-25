import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/tracker.js');
const raw = fs.readFileSync(file);
const gzipped = zlib.gzipSync(raw, { level: 9 });
const kb = gzipped.length / 1024;
console.log(`tracker.js raw=${raw.length} B, gzip=${gzipped.length} B (${kb.toFixed(2)} KiB)`);
if (gzipped.length > 30 * 1024) {
  console.error('FAIL: gzip size exceeds 30 KiB');
  process.exit(1);
}
