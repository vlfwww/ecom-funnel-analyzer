import fs from 'node:fs/promises';
import path from 'node:path';
import { tf } from './tf.js';
import { fileSystem } from './fileIo.js';
import { FEATURES } from './vector.js';
import { buildNetwork, loadModel, listVersions, MODELS_DIR } from './model.js';
import { rocAuc } from './metrics.js';
import { clearResearchCache } from './research.js';

let busy = false;

function toTensor(rows, mean, std, labels) {
  const xData = rows.map((r) => FEATURES.map((k, i) => ((Number(r[k]) || 0) - mean[i]) / (std[i] || 1)));
  return { x: tf.tensor2d(xData), y: tf.tensor2d(labels.map((v) => [v])) };
}

async function holdoutAuc(predict) {
  const raw = JSON.parse(await fs.readFile(path.join(MODELS_DIR, '../data/holdout.json'), 'utf8'));
  const n = Math.min(200, raw.X.length);
  const preds = await predict(raw.X.slice(0, n));
  return rocAuc(raw.y.slice(0, n), preds);
}

/**
 * Дообучение на фидбеке аналитика. Новая версия становится активной только если
 * AUC на holdout не хуже текущей более чем на 0,01. Иначе каталог кандидата удаляется.
 */
export async function trainFromFeedback(samples) {
  if (busy) return { trained: false, reason: 'busy' };
  const clean = (samples || []).filter((s) => s && s.features && (s.label === 0 || s.label === 1));
  if (clean.length < 8) return { trained: false, reason: 'not_enough_labels', count: clean.length };
  busy = true;
  let candidate = null;
  try {
    const active = await loadModel('active');
    const baseline = await holdoutAuc((rows) => active.predict(rows));
    const mean = active.meta.mean;
    const std = active.meta.std;
    const model = buildNetwork();
    const rows = clean.map((s) => s.features);
    const labels = clean.map((s) => s.label);
    const tensors = toTensor(rows, mean, std, labels);
    await model.fit(tensors.x, tensors.y, { epochs: 12, batchSize: 16, verbose: 0 });
    tensors.x.dispose();
    tensors.y.dispose();

    candidate = `fb-${Date.now()}`;
    const dir = path.join(MODELS_DIR, candidate);
    await fs.mkdir(dir, { recursive: true });
    try {
      await model.save(`file://${dir}`);
    } catch {
      await model.save(fileSystem(dir));
    }
    await fs.writeFile(path.join(dir, 'meta.json'), JSON.stringify({
      version: candidate,
      mean,
      std,
      features: FEATURES,
      samples: clean.length,
      parent: active.version,
      trained_at: new Date().toISOString(),
    }, null, 2));

    const trained = await loadModel(candidate);
    const nextAuc = await holdoutAuc((batch) => trained.predict(batch));
    if (!Number.isFinite(nextAuc) || nextAuc + 0.01 < baseline) {
      await fs.rm(dir, { recursive: true, force: true });
      return {
        trained: false,
        rolled_back: true,
        active: active.version,
        baseline_auc: Number(baseline.toFixed(4)),
        candidate_auc: Number.isFinite(nextAuc) ? Number(nextAuc.toFixed(4)) : null,
      };
    }

    const versions = Array.from(new Set([...(await listVersions()), candidate]));
    const registry = { active: candidate, previous: active.version, versions };
    await fs.writeFile(path.join(MODELS_DIR, 'registry.json'), JSON.stringify(registry, null, 2));
    clearResearchCache();
    return {
      trained: true,
      rolled_back: false,
      active: candidate,
      previous: active.version,
      baseline_auc: Number(baseline.toFixed(4)),
      candidate_auc: Number(nextAuc.toFixed(4)),
      samples: clean.length,
    };
  } finally {
    busy = false;
  }
}
