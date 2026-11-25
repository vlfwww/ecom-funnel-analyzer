import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { startApp, resetDb } from '../helpers/env.js';

let ctx;
before(async () => { ctx = await startApp(); });
after(async () => { await ctx.close(); });
beforeEach(async () => { await resetDb(ctx.pool); });

async function register(login, password, role = 'client') {
  const res = await request(ctx.app).post('/api/auth/register').send({ login, password });
  if (role !== 'client' && res.status === 201) {
    await ctx.pool.query('UPDATE users SET role = $1 WHERE login = $2', [role, login.toLowerCase()]);
    const loginRes = await request(ctx.app).post('/api/auth/login').send({ login, password });
    return loginRes;
  }
  return res;
}

test('IT-01 регистрация и вход выдают JWT', async () => {
  const reg = await register('user@test.local', 'Password123!');
  assert.equal(reg.status, 201);
  assert.ok(reg.body.token);
  const login = await request(ctx.app).post('/api/auth/login').send({ login: 'user@test.local', password: 'Password123!' });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);
});

test('IT-02 неверный пароль — 401', async () => {
  await register('user2@test.local', 'Password123!');
  const res = await request(ctx.app).post('/api/auth/login').send({ login: 'user2@test.local', password: 'wrong-password' });
  assert.equal(res.status, 401);
});

test('IT-03 в users хранится bcrypt-хеш со стоимостью 12', async () => {
  await register('hash@test.local', 'Password123!');
  const { rows } = await ctx.pool.query(`SELECT password_hash FROM users WHERE login = 'hash@test.local'`);
  assert.ok(rows[0].password_hash.startsWith('$2'));
  assert.equal(bcrypt.getRounds(rows[0].password_hash), 12);
});

test('IT-04 client на маршруте кабинета — 403', async () => {
  const reg = await register('client@test.local', 'Password123!');
  const res = await request(ctx.app).get('/api/analytics/summary').set('Authorization', `Bearer ${reg.body.token}`);
  assert.equal(res.status, 403);
});

test('IT-05 запрос без токена — 401', async () => {
  const res = await request(ctx.app).get('/api/analytics/summary');
  assert.equal(res.status, 401);
});

test('IT-06 заказ из трех позиций, total равен сумме', async () => {
  const reg = await register('buyer@test.local', 'Password123!');
  const analyst = await register('an@test.local', 'Password123!', 'analyst');
  const proj = await request(ctx.app).post('/api/projects').set('Authorization', `Bearer ${analyst.body.token}`).send({ domain: 'shop.test' });
  // re-login analyst after role update
  const anLogin = await request(ctx.app).post('/api/auth/login').send({ login: 'an@test.local', password: 'Password123!' });
  await ctx.pool.query('UPDATE users SET role = $1 WHERE login = $2', ['admin', 'an@test.local']);
  const adminLogin = await request(ctx.app).post('/api/auth/login').send({ login: 'an@test.local', password: 'Password123!' });
  const p1 = await request(ctx.app).post('/api/products').set('Authorization', `Bearer ${adminLogin.body.token}`).send({ title: 'A', price: 100, stock: 10, category: 't', image_url: '', project_id: proj.body.project?.id });
  // project create returns project; get id from db
  const { rows: projects } = await ctx.pool.query('SELECT id FROM projects LIMIT 1');
  const projectId = projects[0].id;
  await ctx.pool.query('DELETE FROM products');
  const products = [];
  for (const [title, price] of [['A', 100], ['B', 200], ['C', 50]]) {
    const { rows } = await ctx.pool.query(
      `INSERT INTO products(project_id,title,price,stock,category,image_url) VALUES ($1,$2,$3,10,'t','') RETURNING id, price`,
      [projectId, title, price],
    );
    products.push(rows[0]);
  }
  const sessionId = randomUUID();
  const res = await request(ctx.app).post('/api/orders').set('Authorization', `Bearer ${reg.body.token}`).send({
    sessionId,
    customer_name: 'Test',
    phone: '+375291112233',
    address: 'Minsk',
    items: products.map((p) => ({ product_id: p.id, quantity: 1 })),
  });
  assert.equal(res.status, 201);
  assert.equal(Number(res.body.order.total), 350);
  void p1; void anLogin;
});

test('IT-07 нехватка остатка — 409 и откат', async () => {
  const reg = await register('buyer2@test.local', 'Password123!');
  await register('adm@test.local', 'Password123!', 'admin');
  await ctx.pool.query('UPDATE users SET role = $1 WHERE login = $2', ['admin', 'adm@test.local']);
  const admin = await request(ctx.app).post('/api/auth/login').send({ login: 'adm@test.local', password: 'Password123!' });
  await request(ctx.app).post('/api/projects').set('Authorization', `Bearer ${admin.body.token}`).send({ domain: 'shop.test' });
  const { rows: projects } = await ctx.pool.query('SELECT id FROM projects LIMIT 1');
  const { rows: [product] } = await ctx.pool.query(
    `INSERT INTO products(project_id,title,price,stock,category,image_url) VALUES ($1,'X',10,1,'t','') RETURNING id, stock`,
    [projects[0].id],
  );
  const res = await request(ctx.app).post('/api/orders').set('Authorization', `Bearer ${reg.body.token}`).send({
    sessionId: randomUUID(),
    customer_name: 'T', phone: '+375291112233', address: 'Minsk',
    items: [{ product_id: product.id, quantity: 5 }],
  });
  assert.equal(res.status, 409);
  const { rows } = await ctx.pool.query('SELECT stock FROM products WHERE id = $1', [product.id]);
  assert.equal(rows[0].stock, 1);
});

test('IT-08 смена статуса заказа пишет order_status_history', async () => {
  const reg = await register('buyer3@test.local', 'Password123!');
  await register('adm2@test.local', 'Password123!', 'admin');
  await ctx.pool.query('UPDATE users SET role = $1 WHERE login = $2', ['admin', 'adm2@test.local']);
  const admin = await request(ctx.app).post('/api/auth/login').send({ login: 'adm2@test.local', password: 'Password123!' });
  await request(ctx.app).post('/api/projects').set('Authorization', `Bearer ${admin.body.token}`).send({ domain: 'shop.test' });
  const { rows: projects } = await ctx.pool.query('SELECT id FROM projects LIMIT 1');
  const { rows: [product] } = await ctx.pool.query(
    `INSERT INTO products(project_id,title,price,stock,category,image_url) VALUES ($1,'Y',10,5,'t','') RETURNING id`,
    [projects[0].id],
  );
  const created = await request(ctx.app).post('/api/orders').set('Authorization', `Bearer ${reg.body.token}`).send({
    sessionId: randomUUID(),
    customer_name: 'T', phone: '+375291112233', address: 'Minsk',
    items: [{ product_id: product.id, quantity: 1 }],
  });
  const id = created.body.order.id;
  const patch = await request(ctx.app).patch(`/api/orders/${id}/status`).set('Authorization', `Bearer ${admin.body.token}`).send({ status: 'confirmed' });
  assert.equal(patch.status, 200);
  const { rows } = await ctx.pool.query('SELECT status FROM order_status_history WHERE order_id = $1 ORDER BY id', [id]);
  assert.ok(rows.some((r) => r.status === 'confirmed'));
});
