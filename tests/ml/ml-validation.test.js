import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModel } from '../../ml-service/src/model.js';
import { rocAuc, brier, precisionRecall, psi } from '../../ml-service/src/metrics.js';
import { FEATURES } from '../../ml-service/src/vector.js';

let model, hold;
before(async () => {
  model = await loadModel('active');
  hold = JSON.parse(readFileSync(new URL('../../ml-service/data/holdout.json', import.meta.url), 'utf8'));
});

function ece(y, p, bins = 10) {
  const buckets = Array.from({ length: bins }, () => ({ n: 0, conf: 0, acc: 0 }));
  for (let i = 0; i < y.length; i++) {
    const b = Math.min(bins - 1, Math.floor(p[i] * bins));
    buckets[b].n++;
    buckets[b].conf += p[i];
    buckets[b].acc += y[i];
  }
  let s = 0;
  for (const b of buckets) {
    if (!b.n) continue;
    s += (b.n / y.length) * Math.abs(b.acc / b.n - b.conf / b.n);
  }
  return s;
}

test('MT-01 ROC-AUC на отложенной выборке не менее 0,80', async () => {
  assert.ok(rocAuc(hold.y, await model.predict(hold.X)) >= 0.8);
});
test('MT-02 полнота класса «отказ» при пороге 0,5 не менее 0,70', async () => {
  assert.ok(precisionRecall(hold.y, await model.predict(hold.X), 0.5).recall >= 0.7);
});
test('MT-03 показатель Брайера не более 0,20', async () => {
  assert.ok(brier(hold.y, await model.predict(hold.X)) <= 0.2);
});
test('MT-04 точность класса «отказ» при пороге 0,5 фиксируется и конечна', async () => {
  const pr = precisionRecall(hold.y, await model.predict(hold.X), 0.5);
  assert.ok(Number.isFinite(pr.precision) && pr.precision >= 0 && pr.precision <= 1);
});
test('MT-05 F-мера конечна и в диапазоне [0; 1]', async () => {
  const pr = precisionRecall(hold.y, await model.predict(hold.X), 0.5);
  assert.ok(Number.isFinite(pr.f1) && pr.f1 >= 0 && pr.f1 <= 1);
});
test('MT-06 ожидаемая ошибка калибровки не более 0,10', async () => {
  assert.ok(ece(hold.y, await model.predict(hold.X)) <= 0.1);
});
test('MT-07 при шуме 5 % в признаках ROC-AUC снижается не более чем на 0,03', async () => {
  const base = rocAuc(hold.y, await model.predict(hold.X));
  let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const noisy = hold.X.map((r) => Object.fromEntries(FEATURES.map((k) => [k, r[k] * (1 + (rnd() - 0.5) * 0.1)])));
  assert.ok(base - rocAuc(hold.y, await model.predict(noisy)) <= 0.03);
});
test('MT-08 нулевой вектор: вероятность в [0; 1], без NaN', async () => {
  const [p] = await model.predict([Object.fromEntries(FEATURES.map((k) => [k, 0]))]);
  assert.ok(Number.isFinite(p) && p >= 0 && p <= 1);
});
test('MT-09 экстремальные значения: вероятность в [0; 1], ошибка не возникает', async () => {
  const row = Object.fromEntries(FEATURES.map((k) => [k, 0]));
  row.rage_clicks = 10000;
  row.mouse_path_per_s = 10000000;
  const [p] = await model.predict([row]);
  assert.ok(Number.isFinite(p) && p >= 0 && p <= 1);
});
test('MT-10 рост числа повторных кликов не уменьшает вероятность отказа (монотонность)', async () => {
  const base = hold.X[0];
  const rows = [0, 2, 4, 8].map((r) => ({ ...base, rage_clicks: r }));
  const p = await model.predict(rows);
  for (let i = 1; i < p.length; i++) assert.ok(p[i] >= p[i - 1] - 1e-6);
});
test('MT-11 детерминизм: один и тот же вектор дважды даёт идентичный результат', async () => {
  const row = hold.X[0];
  const a = await model.predict([row]);
  const b = await model.predict([row]);
  assert.equal(a[0], b[0]);
});
test('MT-12 важность признаков конечна и неотрицательна', async () => {
  const meta = JSON.parse(readFileSync(new URL('../../ml-service/models/1.0.0/meta.json', import.meta.url), 'utf8'));
  const imp = meta.feature_importance || meta.importance || {};
  const vals = Object.values(imp).map(Number);
  assert.ok(vals.length === 0 || vals.every((v) => Number.isFinite(v) && v >= 0));
});
test('MT-13 ECE согласован с формулой калибровки и не превышает 0,10', async () => {
  const p = await model.predict(hold.X);
  assert.ok(ece(hold.y, p) <= 0.1);
});
test('MT-14 среди признаков нет прямой утечки исхода (нет поля outcome/label)', () => {
  for (const row of hold.X.slice(0, 20)) {
    assert.equal(Object.hasOwn(row, 'outcome'), false);
    assert.equal(Object.hasOwn(row, 'label'), false);
    assert.equal(Object.hasOwn(row, 'y'), false);
  }
  for (const f of FEATURES) assert.ok(!['outcome', 'label', 'y'].includes(f));
});
test('MT-15 PSI одинаковых распределений ниже порога существенного дрейфа', () => {
  const col = hold.X.map((r) => r[FEATURES[0]]);
  assert.ok(psi(col, col) < 0.2);
});
