import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { startApp, resetDb, seedProject, validBatch } from '../helpers/env.js';

let ctx, project;
before(async () => { ctx = await startApp(); });
after(async () => { await ctx.close(); });
beforeEach(async () => { await resetDb(ctx.pool); project = await seedProject(ctx.pool); });

const post = (body, key = project?.apiKey, origin = 'https://shop.test') =>
  request(ctx.app).post('/api/v1/collect').set('X-Project-Key', key).set('Origin', origin).send(body);
const count = async (table, sid) => (await ctx.pool.query(`SELECT count(*)::int AS n FROM ${table} WHERE session_id=$1`, [sid])).rows[0].n;

test('IT-09 корректный пакет: код 202, запись пакета и задание на скоринг', async () => {
  const b = validBatch(); const res = await post(b);
  assert.equal(res.status, 202);
  assert.equal(await count('telemetry_batches', b.sessionId), 1);
  assert.equal(await count('scoring_jobs', b.sessionId), 1);
});
test('IT-10 пакет с нарушенной структурой: код 422, запись не создаётся', async () => {
  const b = validBatch(); delete b.page; const res = await post(b);
  assert.equal(res.status, 422); assert.equal(await count('telemetry_batches', b.sessionId), 0);
});
test('IT-11 событие input со значением, отличным от «***»: код 422', async () => {
  const b = validBatch(); b.events.push({ type: 'input', t: 5, field: 'card', value: '4111111111111111' });
  assert.equal((await post(b)).status, 422); assert.equal(await count('telemetry_batches', b.sessionId), 0);
});
test('IT-12 повторная отправка пакета с тем же seq не создаёт дубликат', async () => {
  const b = validBatch(); await post(b); const again = await post(b);
  assert.ok([200, 202].includes(again.status)); assert.equal(await count('telemetry_batches', b.sessionId), 1);
});
test('IT-13 неверный ключ проекта: код 401', async () => {
  assert.equal((await post(validBatch(), 'efa-wrong')).status, 401);
});
test('IT-14 Origin не совпадает с доменом проекта: код 403', async () => {
  assert.equal((await post(validBatch(), project.apiKey, 'https://evil.example')).status, 403);
});
test('IT-15 превышение лимита запросов на ключ: код 429', async () => {
  const limit = Number(process.env.COLLECT_RATE_LIMIT ?? 600); let last;
  for (let i = 0; i <= limit; i++) last = await post(validBatch(0));
  assert.equal(last.status, 429);
});
