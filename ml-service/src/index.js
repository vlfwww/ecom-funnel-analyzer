import express from 'express';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import path from 'node:path';
import { validateVector, pickVersion, FEATURES } from './vector.js';
import { loadModel, listVersions, MODELS_DIR } from './model.js';


dotenv.config();

const PORT = Number(process.env.PORT || 5001);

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
  // Для ответа API считаем относительную важность по |∂p| при перестановке признака в 0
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

export function createMlApp(overrides = {}) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', async (_req, res) => {
    try {
      const m = await ensureModel();
      res.json({ status: 'ok', model_version: m.version });
    } catch (err) {
      res.status(503).json({ status: 'error', message: err.message });
    }
  });

  app.post('/v1/predict', requireKey, async (req, res) => {
    try {
      const features = req.body?.features;
      const requested = req.body?.model_version || 'active';
      const check = validateVector(features || {});
      if (!check.ok) return res.status(400).json({ error: 'bad_features', details: check.errors });

      let m = await ensureModel();
      const ver = pickVersion(m.registry, requested);
      if (!ver) return res.status(400).json({ error: 'unknown_version' });
      if (ver !== m.version) {
        m = await loadModel(ver);
        loaded = m;
      }

      const p_abandon = await m.predictOne(features);
      const importances = await permutationImportances(m, features);
      return res.json({ p_abandon, model_version: m.version, importances });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'internal' });
    }
  });

  app.post('/v1/activate', requireKey, async (req, res) => {
    const version = req.body?.version;
    const versions = await listVersions();
    if (!versions.includes(version)) return res.status(400).json({ error: 'unknown_version' });
    const registry = { active: version, versions };
    await fs.writeFile(path.join(MODELS_DIR, 'registry.json'), JSON.stringify(registry, null, 2));
    loaded = await loadModel(version);
    return res.json({ active: version });
  });

  app.post('/v1/train', requireKey, async (req, res) => {
    if (!isInternal(req)) return res.status(403).json({ error: 'internal_only' });
    return res.status(501).json({
      error: 'use_cli',
      message: 'Запустите npm run train в каталоге ml-service',
    });
  });

  if (overrides.activate) {
    app.locals.activate = overrides.activate;
  }

  return app;
}

const thisFile = fileURLToPath(import.meta.url);
const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entry === thisFile || process.env.ML_START === '1') {
  const app = createMlApp();
  const host = process.env.ML_BIND_HOST || '127.0.0.1';
  app.listen(PORT, host, () => {
    console.log(`ml-service on http://${host}:${PORT}`);
  });
}
