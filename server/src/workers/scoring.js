import { createBreaker } from '../breaker.js';
import { aggregateFeatures, frictionScore, sessionStatus, backoffMs } from '../features.js';
import { getFrictionWeights } from '../config/friction.js';
import { ScoringClient } from '../services/ScoringClient.js';
import { createPool } from '../db/pool.js';
import { sanitizeVector, detectAnomaly } from '../domain/robustness.js';
import { recordFollowUp } from '../application/recordFollowUp.js';
import { desiredConcurrency } from '../domain/scale.js';
import dotenv from 'dotenv';

dotenv.config();

function buildMlFeatures(features, durationMs) {
  const minutes = Math.max(durationMs / 60000, 1 / 60);
  const seconds = Math.max(durationMs / 1000, 1);
  return {
    clicks_per_min: features.clicks / minutes,
    rage_clicks: features.rage_clicks,
    dead_clicks: features.dead_clicks,
    idle_ratio: features.idle_ratio ?? 0,
    scroll_depth: features.scroll_depth ?? 0,
    mouse_path_per_s: (features.mouse_path_px || 0) / seconds,
    field_revisits: features.field_revisits || 0,
    funnel_step: features.funnel_step || 1,
  };
}

function extractExtra(events) {
  const fieldHits = new Map();
  let funnelStep = 1;
  for (const e of events) {
    if (e.type === 'input' && e.field) {
      fieldHits.set(e.field, (fieldHits.get(e.field) || 0) + 1);
    }
    if (e.type === 'pageview' && e.step) {
      funnelStep = Math.max(funnelStep, Number(e.step) || 1);
    }
    if (e.funnel_step) funnelStep = Math.max(funnelStep, Number(e.funnel_step));
  }
  let field_revisits = 0;
  for (const n of fieldHits.values()) if (n > 1) field_revisits += n - 1;
  return { field_revisits, funnel_step: Math.min(4, Math.max(1, funnelStep)) };
}

/**
 * Фоновый обработчик скоринга (Asynchronous Inference).
 * @param {{ pool: import('pg').Pool, mlUrl: string, serviceKey: string, backoff?: (n:number)=>number, cooldownMs?: number, timeoutMs?: number }} opts
 */
export function createScoringWorker({
  pool,
  mlUrl,
  serviceKey,
  backoff = backoffMs,
  cooldownMs = Number(process.env.CB_COOLDOWN_MS || 30000),
  timeoutMs = Number(process.env.ML_TIMEOUT_MS || 2000),
  grpcTargets = [],
  tlsCaPath = '',
  tlsInsecure = false,
}) {
  const breaker = createBreaker({
    threshold: Number(process.env.CB_THRESHOLD || 5),
    cooldownMs,
  });
  const client = new ScoringClient({ mlUrl, serviceKey, timeoutMs, grpcTargets, tlsCaPath, tlsInsecure });
  const weights = getFrictionWeights();

  async function loadEvents(sessionId) {
    const { rows } = await pool.query(
      `SELECT payload FROM telemetry_batches WHERE session_id = $1 ORDER BY seq`,
      [sessionId],
    );
    const events = [];
    let page = { viewportW: 1440, viewportH: 800, docW: 1440, docH: 2000 };
    for (const row of rows) {
      const p = row.payload;
      if (p.page) page = p.page;
      if (Array.isArray(p.events)) events.push(...p.events);
    }
    const durationMs = events.reduce((m, e) => Math.max(m, e.t || 0), 0) || 1;
    return { events, page, durationMs };
  }

  async function saveFeatures(sessionId, features) {
    await pool.query(
      `INSERT INTO session_features
         (session_id, clicks, rage_clicks, dead_clicks, idle_ms, scroll_depth, mouse_path_px, field_revisits, funnel_step)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (session_id) DO UPDATE SET
         clicks = EXCLUDED.clicks, rage_clicks = EXCLUDED.rage_clicks, dead_clicks = EXCLUDED.dead_clicks,
         idle_ms = EXCLUDED.idle_ms, scroll_depth = EXCLUDED.scroll_depth, mouse_path_px = EXCLUDED.mouse_path_px,
         field_revisits = EXCLUDED.field_revisits, funnel_step = EXCLUDED.funnel_step, updated_at = NOW()`,
      [
        sessionId,
        features.clicks,
        features.rage_clicks,
        features.dead_clicks,
        features.idle_ms,
        features.scroll_depth,
        features.mouse_path_px,
        features.field_revisits,
        features.funnel_step,
      ],
    );
  }

  async function saveResult(sessionId, { fs, pAbandon, modelVersion, status, importances, mlFeatures }) {
    await pool.query(
      `INSERT INTO scoring_results (session_id, friction_score, p_abandon, model_version, status, importances, ml_features)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (session_id) DO UPDATE SET
         friction_score = EXCLUDED.friction_score,
         p_abandon = EXCLUDED.p_abandon,
         model_version = EXCLUDED.model_version,
         status = EXCLUDED.status,
         importances = EXCLUDED.importances,
         ml_features = COALESCE(EXCLUDED.ml_features, scoring_results.ml_features),
         scored_at = NOW()`,
      [
        sessionId,
        fs,
        pAbandon,
        modelVersion,
        status,
        importances ? JSON.stringify(importances) : null,
        mlFeatures ? JSON.stringify(mlFeatures) : null,
      ],
    );
  }

  async function afterScore(sessionId, payload) {
    try {
      await recordFollowUp(pool, { sessionId, ...payload });
    } catch (err) {
      console.error('follow-up', err.message);
    }
  }

  async function processJob(job) {
    const { events, page, durationMs } = await loadEvents(job.session_id);
    const base = aggregateFeatures(events, page, durationMs);
    const extra = extractExtra(events);
    const features = { ...base, ...extra };
    await saveFeatures(job.session_id, features);
    const fs = frictionScore(features, weights);
    const rawVector = buildMlFeatures(features, durationMs);
    const anomaly = detectAnomaly(rawVector);
    const clean = sanitizeVector(rawVector);
    const vector = clean.ok ? clean.features : rawVector;

    if (!breaker.allow()) {
      const st = sessionStatus({ fs, pAbandon: null }) === 'critical' ? 'critical' : 'fallback';
      await saveResult(job.session_id, {
        fs, pAbandon: null, modelVersion: null, status: st === 'critical' ? 'critical' : 'fallback',
        mlFeatures: vector,
      });
      await afterScore(job.session_id, { status: st, pAbandon: null, anomaly });
      // Keep job for later reprocess when breaker closes — mark failed with next attempt
      await pool.query(
        `UPDATE scoring_jobs SET state = 'failed', attempts = attempts + 1,
           next_attempt_at = NOW() + ($2 || ' milliseconds')::interval
         WHERE id = $1`,
        [job.id, String(backoff(job.attempts + 1))],
      );
      return;
    }

    try {
      const pred = await client.predict(vector);
      breaker.success();
      let status = 'scored';
      const ui = sessionStatus({ fs, pAbandon: pred.p_abandon });
      if (ui === 'critical') status = 'critical';
      await saveResult(job.session_id, {
        fs,
        pAbandon: pred.p_abandon,
        modelVersion: pred.model_version,
        status,
        importances: pred.importances,
        mlFeatures: vector,
      });
      await afterScore(job.session_id, { status, pAbandon: pred.p_abandon, anomaly });
      await pool.query(
        `UPDATE scoring_jobs SET state = 'done' WHERE id = $1`,
        [job.id],
      );
    } catch (err) {
      if (err.retryable !== false) breaker.failure();
      const attempts = job.attempts + 1;
      if (attempts >= 5 || err.retryable === false) {
        const st = sessionStatus({ fs, pAbandon: null }) === 'critical' ? 'critical' : 'fallback';
        await saveResult(job.session_id, {
          fs, pAbandon: null, modelVersion: null, status: st === 'critical' ? 'critical' : 'fallback',
          mlFeatures: vector,
        });
        await afterScore(job.session_id, { status: st, pAbandon: null, anomaly });
        await pool.query(
          `UPDATE scoring_jobs SET state = 'failed', attempts = $2 WHERE id = $1`,
          [job.id, attempts],
        );
      } else {
        await pool.query(
          `UPDATE scoring_jobs SET state = 'pending', attempts = $2,
             next_attempt_at = NOW() + ($3 || ' milliseconds')::interval
           WHERE id = $1`,
          [job.id, attempts, String(backoff(attempts))],
        );
      }
    }
  }

  async function runOnce() {
    const clientDb = await pool.connect();
    let job;
    try {
      await clientDb.query('BEGIN');
      const { rows } = await clientDb.query(
        `SELECT id, session_id, attempts FROM scoring_jobs
         WHERE state IN ('pending', 'failed') AND next_attempt_at <= NOW()
         ORDER BY next_attempt_at
         FOR UPDATE SKIP LOCKED
         LIMIT 1`,
      );
      job = rows[0];
      if (!job) {
        await clientDb.query('COMMIT');
        return null;
      }
      await clientDb.query(
        `UPDATE scoring_jobs SET state = 'processing' WHERE id = $1`,
        [job.id],
      );
      await clientDb.query('COMMIT');
    } catch (err) {
      await clientDb.query('ROLLBACK');
      throw err;
    } finally {
      clientDb.release();
    }
    await processJob(job);
    return job.session_id;
  }

  async function reprocessFallback() {
    await pool.query(
      `UPDATE scoring_jobs j
       SET state = 'pending', next_attempt_at = NOW(), attempts = 0
       FROM scoring_results sr
       WHERE sr.session_id = j.session_id AND sr.status IN ('fallback', 'critical')
         AND sr.p_abandon IS NULL`,
    );
    let n = 0;
    while (n < 100) {
      const sid = await runOnce();
      if (!sid) break;
      n++;
    }
    return n;
  }

  return { runOnce, reprocessFallback, breaker };
}

async function publishScale(pool, payload) {
  try {
    await pool.query(
      `INSERT INTO runtime_stats (id, payload, updated_at) VALUES ('scoring-worker', $1::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [JSON.stringify(payload)],
    );
  } catch (err) {
    console.error('runtime_stats', err.message);
  }
}

async function main() {
  const pool = createPool();
  const worker = createScoringWorker({
    pool,
    mlUrl: process.env.ML_SERVICE_URL || 'http://127.0.0.1:5001',
    serviceKey: process.env.ML_SERVICE_KEY || 'dev-ml-service-key-change-me',
    grpcTargets: (process.env.ML_GRPC_TARGETS || '').split(',').map((s) => s.trim()).filter(Boolean),
    tlsCaPath: process.env.ML_TLS_CA || '',
    tlsInsecure: process.env.ML_TLS_INSECURE === '1',
  });
  const max = Number(process.env.WORKER_MAX || 4);
  let inflight = 0;
  console.log('Scoring worker started');
  while (true) {
    try {
      const { rows } = await pool.query(
        `SELECT count(*)::int AS n FROM scoring_jobs
         WHERE state IN ('pending', 'failed') AND next_attempt_at <= NOW()`,
      );
      const pending = rows[0]?.n || 0;
      const concurrency = desiredConcurrency(pending, { max });
      await publishScale(pool, { pending, concurrency, inflight, max });
      if (inflight < concurrency) {
        const slots = concurrency - inflight;
        for (let i = 0; i < slots; i += 1) {
          inflight += 1;
          worker.runOnce()
            .catch((err) => console.error('worker error', err.message))
            .finally(() => { inflight -= 1; });
        }
      }
      await new Promise((r) => setTimeout(r, pending ? 200 : 1000));
    } catch (err) {
      console.error('worker error', err.message);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

const isMain = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/workers/scoring.js');
if (isMain) {
  main();
}
