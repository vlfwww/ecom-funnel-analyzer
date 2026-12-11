import https from 'node:https';
import http from 'node:http';
import { createScoringWorker } from '../workers/scoring.js';
import { economicsQuery } from './reportController.js';
import { renderReportPdf } from '../infrastructure/pdfReport.js';

function mlBase() {
  return (process.env.ML_SERVICE_URL || 'http://127.0.0.1:5001').replace(/\/$/, '');
}

async function mlFetch(pathname, init = {}) {
  const url = new URL(`${mlBase()}${pathname}`);
  const body = init.body || null;
  const lib = url.protocol === 'https:' ? https : http;
  const headers = {
    'content-type': 'application/json',
    'x-service-key': process.env.ML_SERVICE_KEY || 'dev-ml-service-key-change-me',
    ...(init.headers || {}),
  };
  if (body) headers['content-length'] = Buffer.byteLength(body);
  return new Promise((resolve, reject) => {
    const req = lib.request(url, {
      method: init.method || 'GET',
      headers,
      rejectUnauthorized: process.env.ML_TLS_INSECURE === '1' ? false : undefined,
      timeout: 20000,
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString() || '{}';
        resolve({
          ok: (res.statusCode || 500) < 300,
          status: res.statusCode,
          json: async () => JSON.parse(text),
        });
      });
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('timeout')));
    if (body) req.write(body);
    req.end();
  });
}

async function probe(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1500);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    return { up: res.ok, status: res.status };
  } catch (err) {
    return { up: false, error: err.name === 'AbortError' ? 'timeout' : 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

export function createQualityController({ pool }) {
  return {
    async alerts(_req, res) {
      const { rows } = await pool.query(
        `SELECT a.id, a.session_id, a.kind, a.message, a.created_at,
                sr.p_abandon, sr.status
         FROM scoring_alerts a
         LEFT JOIN scoring_results sr ON sr.session_id = a.session_id
         ORDER BY a.created_at DESC
         LIMIT 20`,
      );
      return res.json({ alerts: rows });
    },

    async economics(req, res) {
      const projectId = req.query.project_id ? Number(req.query.project_id) : null;
      return res.json({ economics: await economicsQuery(pool, projectId) });
    },

    async research(_req, res) {
      try {
        const upstream = await mlFetch('/v1/research');
        const body = await upstream.json();
        return res.status(upstream.ok ? 200 : 502).json(body);
      } catch {
        return res.status(502).json({ available: false, error: 'ml_unreachable' });
      }
    },

    async status(_req, res) {
      const jobs = await pool.query(`SELECT state, count(*)::int AS n FROM scoring_jobs GROUP BY state`);
      const runtime = await pool.query(`SELECT payload, updated_at FROM runtime_stats WHERE id = 'scoring-worker'`);
      let ml = { up: false };
      try {
        const upstream = await mlFetch('/health');
        ml = { up: upstream.ok, status: upstream.status };
      } catch {
        ml = { up: false, error: 'unreachable' };
      }
      const ai = await probe(`${(process.env.AI_SERVICE_URL || 'http://127.0.0.1:5002').replace(/\/$/, '')}/healthz`);
      return res.json({
        jobs: Object.fromEntries(jobs.rows.map((r) => [r.state, r.n])),
        worker: runtime.rows[0] || null,
        ml,
        assistant: ai,
      });
    },

    async metrics(_req, res) {
      const jobs = await pool.query(`SELECT state, count(*)::int AS n FROM scoring_jobs GROUP BY state`);
      const lines = ['# TYPE efa_scoring_jobs gauge'];
      for (const row of jobs.rows) lines.push(`efa_scoring_jobs{state="${row.state}"} ${row.n}`);
      res.type('text/plain').send(`${lines.join('\n')}\n`);
    },

    async feedback(req, res) {
      const sessionId = req.params.id;
      const label = Number(req.body?.label);
      if (label !== 0 && label !== 1) return res.status(400).json({ error: 'bad_label' });
      const note = req.body?.note ? String(req.body.note).slice(0, 500) : null;
      const found = await pool.query('SELECT id FROM sessions WHERE id = $1', [sessionId]);
      if (!found.rows[0]) return res.status(404).json({ error: 'not_found' });
      await pool.query(
        `INSERT INTO session_feedback (session_id, user_id, label, note) VALUES ($1,$2,$3,$4)`,
        [sessionId, req.user?.id || null, label, note],
      );
      const samples = await pool.query(
        `SELECT DISTINCT ON (f.session_id) sr.ml_features AS features, f.label
         FROM session_feedback f
         JOIN scoring_results sr ON sr.session_id = f.session_id
         WHERE sr.ml_features IS NOT NULL
         ORDER BY f.session_id, f.created_at DESC
         LIMIT 400`,
      );
      let training = { retrained: false };
      if (samples.rows.length >= 8) {
        try {
          const upstream = await mlFetch('/v1/train', {
            method: 'POST',
            body: JSON.stringify({ samples: samples.rows }),
          });
          training = await upstream.json();
        } catch (err) {
          training = { retrained: false, error: err.message };
        }
      }
      return res.status(201).json({ stored: true, labels: samples.rows.length, training });
    },

    async reprocess(_req, res) {
      const worker = createScoringWorker({
        pool,
        mlUrl: mlBase(),
        serviceKey: process.env.ML_SERVICE_KEY || 'dev-ml-service-key-change-me',
        tlsInsecure: process.env.ML_TLS_INSECURE === '1',
      });
      const n = await worker.reprocessFallback();
      return res.json({ reprocessed: n });
    },

    async pdf(req, res) {
      const { rows } = await pool.query('SELECT * FROM reports WHERE id = $1', [req.params.id]);
      if (!rows[0]) return res.status(404).json({ error: 'not_found' });
      const pdf = await renderReportPdf(rows[0]);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="report-${rows[0].id}.pdf"`);
      return res.send(pdf);
    },
  };
}
