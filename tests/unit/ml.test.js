import test from 'node:test';
import assert from 'node:assert/strict';
import { standardize, validateVector, pickVersion } from '../../ml-service/src/vector.js';
import { rocAuc, brier, precisionRecall, psi } from '../../ml-service/src/metrics.js';

const vec = { clicks_per_min: 14, rage_clicks: 2, dead_clicks: 1, idle_ratio: 0.25, scroll_depth: 0.6, mouse_path_per_s: 310, field_revisits: 3, funnel_step: 3 };

test('UT-32 стандартизация признака: (x − μ) / σ', () => {
  assert.equal(standardize(14, 10, 2), 2);
});
test('UT-33 вектор с отсутствующим признаком и значением вне диапазона отклоняется', () => {
  const miss = { ...vec }; delete miss.rage_clicks;
  assert.deepEqual(validateVector(miss).errors, ['rage_clicks']);
  assert.equal(validateVector({ ...vec, idle_ratio: 1.5 }).ok, false);
  assert.equal(validateVector(vec).ok, true);
});
test('UT-34 выбор версии модели: активная, указанная и несуществующая', () => {
  const reg = { active: '1.1.0', versions: ['1.0.0', '1.1.0'] };
  assert.equal(pickVersion(reg), '1.1.0'); assert.equal(pickVersion(reg, '1.0.0'), '1.0.0'); assert.equal(pickVersion(reg, '9.9.9'), null);
});
test('UT-35 ROC-AUC: идеальное разделение даёт 1, случайные оценки — около 0,5', () => {
  assert.equal(rocAuc([0, 0, 1, 1], [0.1, 0.2, 0.8, 0.9]), 1);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const y = Array.from({ length: 2000 }, () => (rnd() < 0.5 ? 1 : 0)); const p = y.map(() => rnd());
  assert.ok(Math.abs(rocAuc(y, p) - 0.5) < 0.05);
});
test('UT-36 показатель Брайера на известном примере', () => {
  assert.ok(Math.abs(brier([1, 0], [0.8, 0.4]) - 0.1) < 1e-9);
});
test('UT-37 точность, полнота и F-мера при пороге 0,5', () => {
  const r = precisionRecall([1, 1, 0, 0], [0.9, 0.4, 0.6, 0.1]);
  assert.deepEqual([r.precision, r.recall, r.f1], [0.5, 0.5, 0.5]);
});
test('UT-38 PSI одинаковых распределений равен 0, смещённых — больше 0,2', () => {
  const a = Array.from({ length: 1000 }, (_, i) => i / 1000);
  assert.ok(psi(a, a) < 1e-9); assert.ok(psi(a, a.map((v) => v * 0.4 + 0.6)) > 0.2);
});
