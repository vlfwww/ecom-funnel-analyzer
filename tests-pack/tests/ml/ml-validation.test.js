import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModel } from '../../ml-service/src/model.js';     // predict(vectors) -> number[]
import { rocAuc, brier, precisionRecall } from '../../src/ml/metrics.js';
import { FEATURES } from '../../src/ml/vector.js';

let model, hold; // hold = { X: [{...8 признаков}], y: [0|1] } — отложенная тестовая выборка (15 %)
before(async () => { model = await loadModel('active'); hold = JSON.parse(readFileSync('ml-service/data/holdout.json', 'utf8')); });

test('MT-01 ROC-AUC на отложенной выборке не менее 0,80', async () => {
  assert.ok(rocAuc(hold.y, await model.predict(hold.X)) >= 0.8);
});
test('MT-02 полнота класса «отказ» при пороге 0,5 не менее 0,70', async () => {
  assert.ok(precisionRecall(hold.y, await model.predict(hold.X), 0.5).recall >= 0.7);
});
test('MT-03 показатель Брайера не более 0,20', async () => {
  assert.ok(brier(hold.y, await model.predict(hold.X)) <= 0.2);
});
test('MT-07 при шуме 5 % в признаках ROC-AUC снижается не более чем на 0,03', async () => {
  const base = rocAuc(hold.y, await model.predict(hold.X)); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const noisy = hold.X.map((r) => Object.fromEntries(FEATURES.map((k) => [k, r[k] * (1 + (rnd() - 0.5) * 0.1)])));
  assert.ok(base - rocAuc(hold.y, await model.predict(noisy)) <= 0.03);
});
test('MT-08 нулевой вектор: вероятность в [0; 1], без NaN', async () => {
  const [p] = await model.predict([Object.fromEntries(FEATURES.map((k) => [k, 0]))]);
  assert.ok(Number.isFinite(p) && p >= 0 && p <= 1);
});
test('MT-10 рост числа повторных кликов не уменьшает вероятность отказа (монотонность)', async () => {
  const base = hold.X[0]; const rows = [0, 2, 4, 8].map((r) => ({ ...base, rage_clicks: r })); const p = await model.predict(rows);
  for (let i = 1; i < p.length; i++) assert.ok(p[i] >= p[i - 1] - 1e-6);
});
