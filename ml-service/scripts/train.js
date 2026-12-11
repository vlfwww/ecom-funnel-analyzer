/**
 * Обучение модели на СИНТЕТИЧЕСКИХ данных (правила поведения).
 * Затем можно переобучить на реальных сессиях (целевая: 1 — заказ не оформлен).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tf } from '../src/tf.js';
import { fileSystem } from '../src/fileIo.js';
import { FEATURES } from '../src/vector.js';
import { buildNetwork, MODELS_DIR } from '../src/model.js';
import { generateSynthetic, stratifiedSplit } from './synthetic.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VERSION = process.env.MODEL_VERSION || '1.0.0';

function computeMeanStd(rows) {
  const mean = FEATURES.map((k) => rows.reduce((s, r) => s + r[k], 0) / rows.length);
  const std = FEATURES.map((k, i) => {
    const v = rows.reduce((s, r) => s + (r[k] - mean[i]) ** 2, 0) / rows.length;
    return Math.sqrt(v) || 1;
  });
  return { mean, std };
}

function toTensor(rows, mean, std, y) {
  const xData = rows.map((r) => FEATURES.map((k, i) => (r[k] - mean[i]) / std[i]));
  return {
    x: tf.tensor2d(xData),
    y: y ? tf.tensor2d(y.map((v) => [v])) : null,
  };
}

async function main() {
  console.log('Generating synthetic sessions (не реальные данные)...');
  const { X, y } = generateSynthetic(4000, 42);
  const { train, val, test } = stratifiedSplit(X, y);
  const { mean, std } = computeMeanStd(train.X);

  // Взвешенная BCE через оверсэмплинг (позитивный класс ×2 для роста recall)
  const posIdx = train.y.map((v, i) => (v === 1 ? i : -1)).filter((i) => i >= 0);
  const negIdx = train.y.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  const target = Math.max(posIdx.length * 2, negIdx.length);
  const balancedIdx = [];
  for (let i = 0; i < target; i++) {
    balancedIdx.push(posIdx[i % posIdx.length]);
    if (i < negIdx.length * 2) balancedIdx.push(negIdx[i % negIdx.length]);
  }
  const balX = balancedIdx.map((i) => train.X[i]);
  const balY = balancedIdx.map((i) => train.y[i]);

  const model = buildNetwork();
  const tr = toTensor(balX, mean, std, balY);
  const va = toTensor(val.X, mean, std, val.y);

  await model.fit(tr.x, tr.y, {
    epochs: 100,
    batchSize: 32,
    validationData: [va.x, va.y],
    callbacks: tf.callbacks.earlyStopping({ monitor: 'val_loss', patience: 8 }),
    verbose: 1,
  });

  const outDir = path.join(MODELS_DIR, VERSION);
  await fs.mkdir(outDir, { recursive: true });
  try {
    await model.save(`file://${outDir}`);
  } catch {
    await model.save(fileSystem(outDir));
  }
  await fs.writeFile(
    path.join(outDir, 'meta.json'),
    JSON.stringify({ version: VERSION, mean, std, features: FEATURES, synthetic: true }, null, 2),
  );

  // previous = копия для IT-30
  const prev = '0.9.0';
  const prevDir = path.join(MODELS_DIR, prev);
  await fs.mkdir(prevDir, { recursive: true });
  try {
    await model.save(`file://${prevDir}`);
  } catch {
    await model.save(fileSystem(prevDir));
  }
  await fs.writeFile(
    path.join(prevDir, 'meta.json'),
    JSON.stringify({ version: prev, mean, std, features: FEATURES, synthetic: true }, null, 2),
  );

  await fs.writeFile(
    path.join(MODELS_DIR, 'registry.json'),
    JSON.stringify({ active: VERSION, versions: [prev, VERSION] }, null, 2),
  );

  // Holdout 15 %
  const dataDir = path.resolve(__dirname, '../data');
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(
    path.join(dataDir, 'holdout.json'),
    JSON.stringify({ X: test.X, y: test.y }),
  );
  await fs.writeFile(
    path.join(outDir, 'data-manifest.json'),
    JSON.stringify({
      version: VERSION,
      source: 'synthetic',
      seed: 42,
      rows: 4000,
      split: { train: train.X.length, val: val.X.length, test: test.X.length },
    }, null, 2),
  );

  tr.x.dispose();
  tr.y.dispose();
  va.x.dispose();
  va.y.dispose();
  console.log(`Saved model ${VERSION} and holdout.json`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
