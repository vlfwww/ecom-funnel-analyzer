import { randomUUID, createHash } from 'node:crypto';
import pg from 'pg';
import { createApp } from '../../server/src/app.js';
import { migrate } from '../../server/src/db/migrate.js';

let migrated = false;

export async function startApp(overrides = {}) {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Set TEST_DATABASE_URL (database efa_test)');
  const pool = new pg.Pool({ connectionString: url });
  if (!migrated) {
    await migrate(pool);
    migrated = true;
  }
  process.env.COLLECT_RATE_LIMIT = process.env.COLLECT_RATE_LIMIT || '600';
  const app = createApp({ pool, ...overrides });
  return { app, pool, close: () => pool.end() };
}

export async function resetDb(pool) {
  await pool.query(`TRUNCATE users, projects, products, orders, order_items, sessions, telemetry_batches,
    session_features, scoring_results, scoring_jobs, heatmaps, order_status_history RESTART IDENTITY CASCADE`);
}

export async function seedProject(pool, domain = 'shop.test') {
  const apiKey = 'efa-' + randomUUID().replaceAll('-', '');
  const user = await pool.query(
    `INSERT INTO users(login, password_hash, role) VALUES ('analyst@test', 'x', 'analyst') RETURNING id`,
  );
  const p = await pool.query(
    `INSERT INTO projects(user_id, domain, api_key_hash, status) VALUES ($1,$2,$3,'active') RETURNING id`,
    [user.rows[0].id, domain, createHash('sha256').update(apiKey).digest('hex')],
  );
  return { projectId: p.rows[0].id, apiKey, domain };
}

export const validBatch = (seq = 0, sessionId = randomUUID()) => ({
  sessionId,
  seq,
  page: { url: '/checkout', viewportW: 1440, viewportH: 800, docW: 1440, docH: 2000 },
  events: [
    { type: 'click', t: 120, x: 300, y: 450, target: 'button.pay' },
    { type: 'input', t: 900, field: 'card', value: '***' },
  ],
});
