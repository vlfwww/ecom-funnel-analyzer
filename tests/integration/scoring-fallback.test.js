import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, resetDb, seedProject, validBatch } from '../helpers/env.js';
import { startStubMl } from '../helpers/ml.js';           // заглушка ML-сервиса: режимы ok / fail / delay
import { createScoringWorker } from '../../server/src/workers/scoring.js';

let ctx, project, stub;
before(async () => { ctx = await startApp(); stub = await startStubMl(); });
after(async () => { await stub.close(); await ctx.close(); });
beforeEach(async () => { await resetDb(ctx.pool); project = await seedProject(ctx.pool); stub.mode('ok'); });

async function enqueue(sessionId = crypto.randomUUID()) {
  await ctx.pool.query(`INSERT INTO sessions(id, project_id, started_at) VALUES ($1,$2,now())`, [sessionId, project.projectId]);
  await ctx.pool.query(`INSERT INTO telemetry_batches(session_id, seq, payload) VALUES ($1,0,$2)`, [sessionId, JSON.stringify(validBatch(0, sessionId))]);
  await ctx.pool.query(`INSERT INTO scoring_jobs(session_id, state, attempts, next_attempt_at) VALUES ($1,'pending',0,now())`, [sessionId]);
  return sessionId;
}
const result = async (sid) => (await ctx.pool.query('SELECT * FROM scoring_results WHERE session_id=$1', [sid])).rows[0];

test('IT-21 полный цикл: признаки, FS и P_abandon записаны со статусом scored', async () => {
  const sid = await enqueue(); const worker = createScoringWorker({ pool: ctx.pool, mlUrl: stub.url, serviceKey: 'k' });
  await worker.runOnce(); const r = await result(sid);
  assert.equal(r.status, 'scored'); assert.ok(r.p_abandon >= 0 && r.p_abandon <= 1); assert.ok(r.friction_score >= 0 && r.friction_score <= 1);
});
test('IT-22 ML-сервис недоступен: после 5 попыток результат с FS и статусом fallback', async () => {
  stub.mode('fail'); const sid = await enqueue(); const worker = createScoringWorker({ pool: ctx.pool, mlUrl: stub.url, serviceKey: 'k', backoff: () => 0 });
  for (let i = 0; i < 5; i++) await worker.runOnce();
  const r = await result(sid); assert.equal(r.status, 'fallback'); assert.equal(r.p_abandon, null); assert.ok(r.friction_score !== null);
});
test('IT-23 после 5 ошибок подряд вызовы ML приостанавливаются (Circuit Breaker открыт)', async () => {
  stub.mode('fail'); const worker = createScoringWorker({ pool: ctx.pool, mlUrl: stub.url, serviceKey: 'k', backoff: () => 0 });
  for (let i = 0; i < 5; i++) { await enqueue(); await worker.runOnce(); }
  const calls = stub.calls; await enqueue(); await worker.runOnce();
  assert.equal(stub.calls, calls); assert.equal(worker.breaker.state, 'open');
});
test('IT-24 после восстановления ML задания в статусе fallback обрабатываются повторно', async () => {
  stub.mode('fail'); const sid = await enqueue(); const worker = createScoringWorker({ pool: ctx.pool, mlUrl: stub.url, serviceKey: 'k', backoff: () => 0, cooldownMs: 0 });
  for (let i = 0; i < 5; i++) await worker.runOnce();
  stub.mode('ok'); await worker.reprocessFallback(); assert.equal((await result(sid)).status, 'scored');
});
test('IT-25 время ответа /collect не зависит от задержки ML-сервиса', async () => {
  const { default: request } = await import('supertest'); stub.mode('delay', 3000);
  const t0 = Date.now(); const res = await request(ctx.app).post('/api/v1/collect').set('X-Project-Key', project.apiKey).set('Origin', 'https://shop.test').send(validBatch());
  assert.equal(res.status, 202); assert.ok(Date.now() - t0 < 500);
});
