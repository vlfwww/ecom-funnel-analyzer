import express from 'express';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import path from 'node:path';
import { validateVector, pickVersion, sanitizeVector, FEATURES } from './vector.js';
import { loadModel, listVersions, MODELS_DIR } from './model.js';
import { backend, deviceRequested } from './tf.js';
import { buildResearchReport } from './research.js';
import { trainFromFeedback } from './feedbackTrain.js';
import { startGrpc } from './grpc.js';

dotenv.config();

const PORT = Number(process.env.PORT || 5001);
const predictions = { total: 0, sanitized: 0, errors: 0 };

let loaded = null;

function serviceKey() {
  return process.env.ML_SERVICE_KEY || 'dev-ml-service-key-change-me';
}

async function ensureModel() {
  if (!loaded) loaded = await loadModel('active');
  return loaded;
}

function requireKey(req, res, next) {
  const key = req.get('x-service-key');
  if (key !== serviceKey()) return res.status(401).json({ error: 'unauthorized' });
  return next();
}

function isInternal(req) {
  const ip = req.ip || req.socket.remoteAddress || '';
  const allow = (process.env.ALLOW_TRAIN_FROM || '127.0.0.1,::1,::ffff:127.0.0.1').split(',');
  return allow.some((a) => ip.includes(a.replace('::ffff:', ''))) || ip === '::1' || ip.endsWith('127.0.0.1');
}

async function permutationImportances(model, sample) {
  const baseP = await model.predict([sample]);
  const importances = {};
  for (const k of FEATURES) {
    const mutated = { ...sample, [k]: 0 };
    const [p] = await model.predict([mutated]);
    importances[k] = Math.abs(baseP[0] - p);
  }
  const sum = Object.values(importances).reduce((a, b) => a + b, 0) || 1;
  for (const k of FEATURES) importances[k] = importances[k] / sum;
  return importances;
}

export async function scoreFeatures(features, requested = 'active') {
  const clean = sanitizeVector(features || {});
  if (!clean.ok) {
    const err = new Error('bad_features');
    err.code = 'BAD_FEATURES';
    err.details = clean.errors;
    throw err;
  }
  const check = validateVector(clean.features);
  if (!check.ok) {
    const err = new Error('bad_features');
    err.code = 'BAD_FEATURES';
    err.details = check.errors;
    throw err;
  }

  let m = await ensureModel();
  const ver = pickVersion(m.registry, requested);
  if (!ver) {
    const err = new Error('unknown_version');
    err.code = 'UNKNOWN_VERSION';
    throw err;
  }
  if (ver !== m.version) {
    m = await loadModel(ver);
    loaded = m;
  }
  const p_abandon = await m.predictOne(clean.features);
  const importances = await permutationImportances(m, clean.features);
  predictions.total += 1;
  if (clean.clipped.length) predictions.sanitized += 1;
  return {
    p_abandon,
    model_version: m.version,
    importances,
    sanitized: clean.clipped.length > 0,
  };
}

export function createMlApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', async (_req, res) => {
    try {
      const m = await ensureModel();
      res.json({
        status: 'ok',
        model_version: m.version,
        device_requested: deviceRequested,
        device_backend: backend,
      });
    } catch (err) {
      res.status(503).json({ status: 'error', message: err.message });
    }
  });

  app.get('/metrics', (_req, res) => {
    const lines = [
      '# HELP efa_ml_predictions_total Сколько векторов принял этот узел',
      '# TYPE efa_ml_predictions_total counter',
      `efa_ml_predictions_total ${predictions.total}`,
      '# HELP efa_ml_sanitized_total Сколько векторов пришлось обрезать',
      '# TYPE efa_ml_sanitized_total counter',
      `efa_ml_sanitized_total ${predictions.sanitized}`,
      `efa_ml_predict_errors_total ${predictions.errors}`,
    ];
    res.type('text/plain').send(`${lines.join('\n')}\n`);
  });

  app.post('/v1/predict', requireKey, async (req, res) => {
    try {
      const body = await scoreFeatures(req.body?.features, req.body?.model_version || 'active');
      return res.json(body);
    } catch (err) {
      if (err.code === 'BAD_FEATURES' || err.code === 'UNKNOWN_VERSION') {
        return res.status(400).json({ error: err.code === 'UNKNOWN_VERSION' ? 'unknown_version' : 'bad_features', details: err.details });
      }
      predictions.errors += 1;
      console.error(err);
      return res.status(500).json({ error: 'internal' });
    }
  });

  app.post('/v1/activate', requireKey, async (req, res) => {
    const version = req.body?.version;
    const versions = await listVersions();
    if (!versions.includes(version)) return res.status(400).json({ error: 'unknown_version' });
    let previous = null;
    try {
      const current = JSON.parse(await fs.readFile(path.join(MODELS_DIR, 'registry.json'), 'utf8'));
      previous = current.active;
    } catch { /* нет реестра */ }
    const registry = { active: version, previous, versions };
    await fs.writeFile(path.join(MODELS_DIR, 'registry.json'), JSON.stringify(registry, null, 2));
    loaded = await loadModel(version);
    return res.json({ active: version, previous });
  });

  app.get('/v1/research', requireKey, async (_req, res) => {
    try {
      const report = await buildResearchReport(ensureModel);
      return res.json(report);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ available: false, error: 'research_failed' });
    }
  });

  app.post('/v1/train', requireKey, async (req, res) => {
    if (Array.isArray(req.body?.samples)) {
      try {
        const result = await trainFromFeedback(req.body.samples);
        loaded = null;
        return res.status(result.trained || result.rolled_back ? 200 : 202).json(result);
      } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'train_failed', rolled_back: true });
      }
    }
    if (!isInternal(req)) return res.status(403).json({ error: 'internal_only' });
    return res.status(501).json({
      error: 'use_cli',
      message: 'Запустите npm run train в каталоге ml-service',
    });
  });

  return app;
}

const thisFile = fileURLToPath(import.meta.url);
const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entry === thisFile || process.env.ML_START === '1') {
  const app = createMlApp();
  const host = process.env.ML_BIND_HOST || '127.0.0.1';
  app.listen(PORT, host, () => {
    console.log(`ml-service on http://${host}:${PORT} (${deviceRequested}/${backend})`);
  });
  const grpcPort = Number(process.env.GRPC_PORT || 0);
  if (grpcPort) {
    startGrpc({ port: grpcPort, host, scoreFeatures }).catch((err) => {
      console.error('gRPC не запущен', err.message);
    });
  }
}
