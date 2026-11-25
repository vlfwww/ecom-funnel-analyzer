import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModel } from '../src/model.js';
import { FEATURES } from '../src/vector.js';
import { rocAuc, brier, precisionRecall } from '../src/metrics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function fsBaseline(X) {
  // Прогноз только по FS-подобной эвристике
  return X.map((r) =>
    Math.min(1, 0.2 * r.rage_clicks + 0.1 * r.dead_clicks + 0.4 * r.idle_ratio),
  );
}

function logisticRegressionPredict(X, y, epochs = 200, lr = 0.05) {
  const n = FEATURES.length;
  let w = Array(n).fill(0);
  let b = 0;
  for (let e = 0; e < epochs; e++) {
    let gb = 0;
    const gw = Array(n).fill(0);
    for (let i = 0; i < X.length; i++) {
      const z = FEATURES.reduce((s, k, j) => s + w[j] * X[i][k], b);
      const p = 1 / (1 + Math.exp(-z));
      const err = p - y[i];
      gb += err;
      FEATURES.forEach((k, j) => {
        gw[j] += err * X[i][k];
      });
    }
    b -= (lr * gb) / X.length;
    w = w.map((wj, j) => wj - (lr * gw[j]) / X.length);
  }
  return (row) => {
    const z = FEATURES.reduce((s, k, j) => s + w[j] * row[k], b);
    return 1 / (1 + Math.exp(-z));
  };
}

async function main() {
  const hold = JSON.parse(
    await fs.readFile(path.resolve(__dirname, '../data/holdout.json'), 'utf8'),
  );
  const model = await loadModel('active');
  const t0 = process.hrtime.bigint();
  const preds = await model.predict(hold.X);
  const t1 = process.hrtime.bigint();
  const ms = Number(t1 - t0) / 1e6;
  const p95 = ms; // batch; для одиночных — ниже

  // p95 одиночных инференсов
  const times = [];
  for (let i = 0; i < Math.min(200, hold.X.length); i++) {
    const a = process.hrtime.bigint();
    await model.predict([hold.X[i]]);
    const b = process.hrtime.bigint();
    times.push(Number(b - a) / 1e6);
  }
  times.sort((a, b) => a - b);
  const p95single = times[Math.floor(times.length * 0.95)];

  const auc = rocAuc(hold.y, preds);
  const br = brier(hold.y, preds);
  const pr = precisionRecall(hold.y, preds, 0.5);

  const fsPred = fsBaseline(hold.X);
  const logPredFn = logisticRegressionPredict(hold.X, hold.y);
  const logPred = hold.X.map(logPredFn);

  const rows = [
    ['Метрика', 'Модель', 'FS baseline', 'Лог. регрессия'],
    ['ROC-AUC', auc.toFixed(4), rocAuc(hold.y, fsPred).toFixed(4), rocAuc(hold.y, logPred).toFixed(4)],
    ['Precision', pr.precision.toFixed(4), precisionRecall(hold.y, fsPred).precision.toFixed(4), precisionRecall(hold.y, logPred).precision.toFixed(4)],
    ['Recall', pr.recall.toFixed(4), precisionRecall(hold.y, fsPred).recall.toFixed(4), precisionRecall(hold.y, logPred).recall.toFixed(4)],
    ['F1', pr.f1.toFixed(4), precisionRecall(hold.y, fsPred).f1.toFixed(4), precisionRecall(hold.y, logPred).f1.toFixed(4)],
    ['Brier', br.toFixed(4), brier(hold.y, fsPred).toFixed(4), brier(hold.y, logPred).toFixed(4)],
    ['Inference p95 мс', p95single.toFixed(2), '—', '—'],
  ];

  console.log('Результаты evaluate (синтетический holdout):');
  for (const r of rows) console.log(r.join('\t'));
  console.log(`Batch predict ${hold.X.length} rows: ${ms.toFixed(2)} ms`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
