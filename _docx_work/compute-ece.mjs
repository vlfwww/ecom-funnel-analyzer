import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadModel } from "../ml-service/src/model.js";
import { rocAuc } from "../ml-service/src/metrics.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const hold = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../ml-service/data/holdout.json"), "utf8"),
);

function ece(y, p, bins = 10) {
  const buckets = Array.from({ length: bins }, () => ({ n: 0, conf: 0, acc: 0 }));
  for (let i = 0; i < y.length; i++) {
    const b = Math.min(bins - 1, Math.floor(p[i] * bins));
    buckets[b].n++;
    buckets[b].conf += p[i];
    buckets[b].acc += y[i];
  }
  let s = 0;
  const N = y.length;
  for (const b of buckets) {
    if (!b.n) continue;
    const conf = b.conf / b.n;
    const acc = b.acc / b.n;
    s += (b.n / N) * Math.abs(acc - conf);
  }
  return s;
}

function bootstrapAuc(y, p, rounds = 1000) {
  const n = y.length;
  const aucs = [];
  for (let r = 0; r < rounds; r++) {
    const ys = [];
    const ps = [];
    for (let i = 0; i < n; i++) {
      const j = Math.floor(Math.random() * n);
      ys.push(y[j]);
      ps.push(p[j]);
    }
    const a = rocAuc(ys, ps);
    if (!Number.isNaN(a)) aucs.push(a);
  }
  aucs.sort((a, b) => a - b);
  const lo = aucs[Math.floor(aucs.length * 0.025)];
  const hi = aucs[Math.floor(aucs.length * 0.975)];
  return { lo, hi, width: hi - lo, mean: aucs.reduce((s, v) => s + v, 0) / aucs.length };
}

const model = await loadModel("active");
const preds = await model.predict(hold.X);
const e = ece(hold.y, preds);
const boot = bootstrapAuc(hold.y, preds, 1000);
console.log(JSON.stringify({ ece: e, bootstrap: boot }, null, 2));
