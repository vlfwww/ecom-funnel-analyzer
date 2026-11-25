import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { startApp, resetDb, seedProject, validBatch } from '../helpers/env.js';
import request from 'supertest';

let ctx;
before(async () => { ctx = await startApp(); });
after(async () => { await ctx.close(); });
beforeEach(async () => { await resetDb(ctx.pool); });

test('IT-16 миграции применяются на пустую БД и повторно', async () => {
  const { migrate } = await import('../../server/src/db/migrate.js');
  await migrate(ctx.pool);
  await migrate(ctx.pool);
  const { rows } = await ctx.pool.query('SELECT count(*)::int AS n FROM schema_migrations');
  assert.ok(rows[0].n >= 8);
});

test('IT-17 каскадное удаление проекта', async () => {
  const project = await seedProject(ctx.pool);
  const sid = randomUUID();
  await ctx.pool.query(`INSERT INTO sessions(id, project_id) VALUES ($1,$2)`, [sid, project.projectId]);
  await ctx.pool.query(`INSERT INTO telemetry_batches(session_id, seq, payload) VALUES ($1,0,$2)`, [sid, JSON.stringify(validBatch(0, sid))]);
  await ctx.pool.query('DELETE FROM projects WHERE id = $1', [project.projectId]);
  const { rows } = await ctx.pool.query('SELECT count(*)::int AS n FROM sessions WHERE id = $1', [sid]);
  assert.equal(rows[0].n, 0);
});

test('IT-18 UNIQUE (session_id, seq) на уровне БД', async () => {
  const project = await seedProject(ctx.pool);
  const sid = randomUUID();
  await ctx.pool.query(`INSERT INTO sessions(id, project_id) VALUES ($1,$2)`, [sid, project.projectId]);
  const payload = JSON.stringify(validBatch(0, sid));
  await ctx.pool.query(`INSERT INTO telemetry_batches(session_id, seq, payload) VALUES ($1,0,$2)`, [sid, payload]);
  await assert.rejects(() =>
    ctx.pool.query(`INSERT INTO telemetry_batches(session_id, seq, payload) VALUES ($1,0,$2)`, [sid, payload]),
  );
});

test('IT-19 список сессий: сортировка и фильтры', async () => {
  const project = await seedProject(ctx.pool);
  await ctx.pool.query(`UPDATE users SET role='analyst' WHERE id=(SELECT user_id FROM projects WHERE id=$1)`, [project.projectId]);
  // login token via inserting known hash is heavy — use register path
  const bcrypt = (await import('bcrypt')).default;
  const hash = await bcrypt.hash('Password123!', 12);
  const { rows: [u] } = await ctx.pool.query(
    `INSERT INTO users(login,password_hash,role) VALUES ('an19@test.local',$1,'analyst') RETURNING id`,
    [hash],
  );
  await ctx.pool.query('UPDATE projects SET user_id=$1 WHERE id=$2', [u.id, project.projectId]);
  const login = await request(ctx.app).post('/api/auth/login').send({ login: 'an19@test.local', password: 'Password123!' });
  const s1 = randomUUID(); const s2 = randomUUID();
  await ctx.pool.query(`INSERT INTO sessions(id,project_id) VALUES ($1,$2),($3,$2)`, [s1, project.projectId, s2]);
  await ctx.pool.query(`INSERT INTO scoring_results(session_id,friction_score,status) VALUES ($1,0.9,'critical'),($2,0.1,'scored')`, [s1, s2]);
  const res = await request(ctx.app).get(`/api/projects/${project.projectId}/sessions?min_fs=0.5`)
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(res.status, 200);
  assert.ok(res.body.items.length >= 1);
  assert.ok(Number(res.body.items[0].friction_score) >= Number(res.body.items.at(-1)?.friction_score ?? 0));
  void createHash;
});

test('IT-20 точки тепловой карты', async () => {
  const project = await seedProject(ctx.pool);
  const bcrypt = (await import('bcrypt')).default;
  const hash = await bcrypt.hash('Password123!', 12);
  const { rows: [u] } = await ctx.pool.query(
    `INSERT INTO users(login,password_hash,role) VALUES ('an20@test.local',$1,'analyst') RETURNING id`,
    [hash],
  );
  await ctx.pool.query('UPDATE projects SET user_id=$1 WHERE id=$2', [u.id, project.projectId]);
  const login = await request(ctx.app).post('/api/auth/login').send({ login: 'an20@test.local', password: 'Password123!' });
  const sid = randomUUID();
  const batch = validBatch(0, sid);
  batch.page.url = '/checkout';
  batch.events = [{ type: 'click', t: 1, x: 100, y: 200, target: 'a' }];
  await ctx.pool.query(`INSERT INTO sessions(id,project_id) VALUES ($1,$2)`, [sid, project.projectId]);
  await ctx.pool.query(`INSERT INTO telemetry_batches(session_id,seq,payload) VALUES ($1,0,$2)`, [sid, JSON.stringify(batch)]);
  const res = await request(ctx.app).get(`/api/projects/${project.projectId}/heatmap?page=/checkout`)
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.points));
  assert.ok(res.body.points.length >= 1);
});
