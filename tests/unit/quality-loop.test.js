import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeVector, detectAnomaly } from '../../server/src/domain/robustness.js';
import { planFollowUp } from '../../server/src/domain/followup.js';
import { economicEffect } from '../../server/src/domain/economics.js';
import { desiredConcurrency } from '../../server/src/domain/scale.js';
import { kFoldLogisticAuc, twoProportionZ, confusion } from '../../ml-service/src/stats.js';

const vector = {
  clicks_per_min: 14,
  rage_clicks: 2,
  dead_clicks: 1,
  idle_ratio: 0.25,
  scroll_depth: 0.6,
  mouse_path_per_s: 310,
  field_revisits: 3,
  funnel_step: 3,
};

test('искажённый вектор обрезается и остаётся пригодным для скоринга', () => {
  const dirty = { ...vector, idle_ratio: 4, rage_clicks: 80.2, funnel_step: 9 };
  const clean = sanitizeVector(dirty);
  assert.equal(clean.ok, true);
  assert.equal(clean.features.idle_ratio, 1);
  assert.equal(clean.features.rage_clicks, 40);
  assert.equal(clean.features.funnel_step, 4);
  assert.equal(sanitizeVector({ ...vector, clicks_per_min: 'нет' }).ok, false);
});

test('аномалия фиксируется, но действие — обрезать и оценить, а не отбросить сессию', () => {
  const anomaly = detectAnomaly({ ...vector, rage_clicks: 20, mouse_path_per_s: 4500 });
  assert.equal(anomaly.anomalous, true);
  assert.equal(anomaly.action, 'clip_and_score');
  const steps = planFollowUp({ status: 'scored', pAbandon: 0.2, anomaly });
  assert.equal(steps[0].kind, 'anomaly');
});

test('критическая оценка ставит сессию в разбор', () => {
  const steps = planFollowUp({ status: 'critical', pAbandon: 0.9, anomaly: { anomalous: false } });
  assert.ok(steps.some((s) => s.kind === 'review'));
});

test('экономический эффект считается от критических сессий и среднего чека', () => {
  const effect = economicEffect({ sessions: 100, orders: 20, revenue: 2000, critical: 10 });
  assert.equal(effect.average_order, 100);
  assert.equal(effect.conversion, 0.2);
  assert.equal(effect.extra_orders, 0.4);
  assert.equal(effect.extra_revenue, 40);
});

test('параллельность воркера растёт с очередью и упирается в потолок', () => {
  assert.equal(desiredConcurrency(0), 1);
  assert.equal(desiredConcurrency(5, { perJob: 4, max: 4 }), 2);
  assert.equal(desiredConcurrency(100, { perJob: 4, max: 4 }), 4);
});

test('кросс-валидация и z-тест возвращают конечные числа', () => {
  const rows = [];
  const labels = [];
  for (let i = 0; i < 40; i += 1) {
    const positive = i % 2 === 0;
    rows.push({ rage_clicks: positive ? 4 : 0, idle_ratio: positive ? 0.8 : 0.1 });
    labels.push(positive ? 1 : 0);
  }
  const cv = kFoldLogisticAuc(rows, labels, 4);
  assert.equal(cv.folds.length, 4);
  assert.ok(cv.mean_auc > 0.5);
  const z = twoProportionZ(30, 40, 10, 40);
  assert.equal(z.reject_h0, true);
  assert.deepEqual(confusion([1, 0, 1], [0.8, 0.2, 0.4]), { tp: 1, fp: 0, tn: 1, fn: 1, threshold: 0.5 });
});
