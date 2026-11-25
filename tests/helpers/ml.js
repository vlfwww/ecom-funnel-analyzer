import http from 'node:http';
import { createMlApp } from '../../ml-service/src/index.js';
import { loadModel, MODELS_DIR } from '../../ml-service/src/model.js';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function startMlService({ serviceKey = 'test-service-key' } = {}) {
  process.env.ML_SERVICE_KEY = serviceKey;
  // Активная версия на старте — 1.0.0 (для IT-30: previous = 0.9.0)
  const registryPath = path.join(MODELS_DIR, 'registry.json');
  await fs.writeFile(
    registryPath,
    JSON.stringify({ active: '1.0.0', versions: ['0.9.0', '1.0.0'] }, null, 2),
  );
  const { createMlApp } = await import('../../ml-service/src/index.js');
  const app = createMlApp();
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}`;
  // Сброс in-memory модели
  await fetch(`${url}/v1/activate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-service-key': serviceKey },
    body: JSON.stringify({ version: '1.0.0' }),
  }).catch(() => {});
  return {
    url,
    close: () => new Promise((r) => server.close(r)),
    async activate(version) {
      const ver = version === 'previous' ? '0.9.0' : version;
      const res = await fetch(`${url}/v1/activate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-service-key': serviceKey },
        body: JSON.stringify({ version: ver }),
      });
      if (!res.ok) throw new Error(`activate failed: ${res.status}`);
    },
  };
}

export async function startStubMl() {
  let mode = 'ok';
  let delayMs = 0;
  let calls = 0;
  const server = http.createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/v1/predict') {
      calls += 1;
      if (mode === 'fail') {
        res.writeHead(503);
        res.end('fail');
        return;
      }
      if (mode === 'delay') await new Promise((r) => setTimeout(r, delayMs));
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          p_abandon: 0.42,
          model_version: 'stub-1.0',
          importances: Object.fromEntries(
            [
              'clicks_per_min',
              'rage_clicks',
              'dead_clicks',
              'idle_ratio',
              'scroll_depth',
              'mouse_path_per_s',
              'field_revisits',
              'funnel_step',
            ].map((k) => [k, 0.125]),
          ),
        }),
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    get calls() {
      return calls;
    },
    mode(m, delay = 0) {
      mode = m;
      delayMs = delay;
    },
    close: () => new Promise((r) => server.close(r)),
  };
}
