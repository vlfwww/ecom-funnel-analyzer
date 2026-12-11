import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rocAuc, precisionRecall } from './metrics.js';
import { kFoldLogisticAuc, twoProportionZ, confusion, withNoise } from './stats.js';
import { backend } from './tf.js';

const holdoutPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data/holdout.json');

let cached = null;

function fsBaseline(rows) {
  return rows.map((r) => Math.min(1, 0.2 * r.rage_clicks + 0.1 * r.dead_clicks + 0.4 * r.idle_ratio));
}

/**
 * Holdout рабочей сети, 5-fold логистического бейзлайна, проверка гипотезы,
 * разбор ошибок и устойчивость к шуму.
 * @param {() => Promise<import('./model.js').loadModel extends Function ? any : never>} loadModel
 */
export async function buildResearchReport(loadModel) {
  if (cached) return cached;
  const raw = JSON.parse(await fs.readFile(holdoutPath, 'utf8'));
  const n = Math.min(240, raw.X.length);
  const X = raw.X.slice(0, n);
  const y = raw.y.slice(0, n);
  const cv = kFoldLogisticAuc(X, y, 5);
  const model = await loadModel('active');
  const preds = await model.predict(X);
  const auc = rocAuc(y, preds);
  const pr = precisionRecall(y, preds, 0.5);
  const base = fsBaseline(X);
  const basePr = precisionRecall(y, base, 0.5);
  const positives = y.filter((v) => v === 1).length || 1;
  const modelHits = y.reduce((s, yy, i) => s + (yy === 1 && preds[i] >= 0.5 ? 1 : 0), 0);
  const baseHits = y.reduce((s, yy, i) => s + (yy === 1 && base[i] >= 0.5 ? 1 : 0), 0);
  const test = twoProportionZ(modelHits, positives, baseHits, positives);
  const noisyPreds = await model.predict(withNoise(X));
  const noisyAuc = rocAuc(y, noisyPreds);
  const slices = {};
  X.forEach((row, i) => {
    const key = String(row.funnel_step);
    if (!slices[key]) slices[key] = { n: 0, false_negative: 0, false_positive: 0 };
    slices[key].n += 1;
    const pred = preds[i] >= 0.5 ? 1 : 0;
    if (pred === 0 && y[i] === 1) slices[key].false_negative += 1;
    if (pred === 1 && y[i] === 0) slices[key].false_positive += 1;
  });
  cached = {
    available: true,
    sample_size: n,
    device_backend: backend,
    model_version: model.version,
    holdout: {
      roc_auc: Number(auc.toFixed(4)),
      precision: Number(pr.precision.toFixed(4)),
      recall: Number(pr.recall.toFixed(4)),
      f1: Number(pr.f1.toFixed(4)),
    },
    cross_validation: {
      model: 'логистическая регрессия',
      ...cv,
      note: 'Рабочая сеть оценивается на отложенной выборке; кросс-валидация считается для линейного бейзлайна на тех же признаках.',
    },
    hypothesis: {
      h0: 'Recall рабочей сети не отличается от эвристики индекса затруднений',
      model_recall_hits: modelHits,
      baseline_recall_hits: baseHits,
      positives,
      baseline_recall: Number(basePr.recall.toFixed(4)),
      ...test,
      conclusion: test.reject_h0
        ? 'На уровне 0,05 recall сети отличается от эвристики индекса.'
        : 'На уровне 0,05 отличие recall от эвристики индекса не подтверждено.',
    },
    errors: {
      ...confusion(y, preds, 0.5),
      by_funnel_step: slices,
    },
    robustness: {
      clean_auc: Number(auc.toFixed(4)),
      noisy_auc: Number(noisyAuc.toFixed(4)),
      auc_drop: Number((auc - noisyAuc).toFixed(4)),
      noise: 'равномерный шум ±15% масштаба признака, шаг воронки без шума',
    },
  };
  return cached;
}

export function clearResearchCache() {
  cached = null;
}
