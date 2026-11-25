import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tf } from './tf.js';
import { fileSystem } from './fileIo.js';
import { FEATURES, standardize } from './vector.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const MODELS_DIR = path.resolve(__dirname, '../models');

export async function listVersions() {
  const entries = await fs.readdir(MODELS_DIR, { withFileTypes: true }).catch(() => []);
  return entries.filter((e) => e.isDirectory()).map((e) => e.name).sort();
}

/**
 * @param {string} version 'active' или конкретная версия
 */
export async function loadModel(version = 'active') {
  const registryPath = path.join(MODELS_DIR, 'registry.json');
  let registry = { active: '1.0.0', versions: ['1.0.0'] };
  try {
    registry = JSON.parse(await fs.readFile(registryPath, 'utf8'));
  } catch {
    /* use default */
  }
  const ver = version === 'active' ? registry.active : version;
  const dir = path.join(MODELS_DIR, ver);
  const meta = JSON.parse(await fs.readFile(path.join(dir, 'meta.json'), 'utf8'));
  let model;
  try {
    model = await tf.loadLayersModel(`file://${path.join(dir, 'model.json')}`);
  } catch {
    model = await tf.loadLayersModel(fileSystem(dir));
  }

  function vectorToTensor(vectors) {
    const rows = vectors.map((v) =>
      FEATURES.map((k, i) => standardize(Number(v[k]) || 0, meta.mean[i], meta.std[i] || 1)),
    );
    return tf.tensor2d(rows);
  }

  return {
    version: ver,
    meta,
    model,
    registry,
    async predict(vectors) {
      const x = vectorToTensor(vectors);
      const y = model.predict(x);
      const data = await y.data();
      x.dispose();
      y.dispose();
      return Array.from(data);
    },
    async predictOne(features) {
      const [p] = await this.predict([features]);
      return p;
    },
  };
}

export function buildNetwork() {
  const m = tf.sequential();
  m.add(tf.layers.dense({ units: 16, activation: 'relu', inputShape: [FEATURES.length] }));
  m.add(tf.layers.dropout({ rate: 0.2 }));
  m.add(tf.layers.dense({ units: 8, activation: 'relu' }));
  m.add(tf.layers.dense({ units: 1, activation: 'sigmoid' }));
  m.compile({
    optimizer: tf.train.adam(0.001),
    loss: 'binaryCrossentropy',
    metrics: ['accuracy'],
  });
  return m;
}
