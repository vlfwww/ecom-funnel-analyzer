import bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'node:crypto';
import dotenv from 'dotenv';
import { createPool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { frictionScore } from '../src/features.js';

dotenv.config();

const DEMO_PASSWORD = 'Password123!';

async function seed() {
  const pool = createPool();
  await migrate(pool);

  const { rows: existingUsers } = await pool.query(
    `SELECT 1 FROM users WHERE login = 'admin@demo.local' LIMIT 1`,
  );
  if (existingUsers.length) {
    console.log('Seed skipped: demo users already exist');
    console.log('Users (password Password123!):');
    console.log('  client@demo.local / analyst@demo.local / admin@demo.local');
    await pool.end();
    return;
  }

  const hash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const users = [
    ['client@demo.local', 'client'],
    ['analyst@demo.local', 'analyst'],
    ['admin@demo.local', 'admin'],
  ];
  const userIds = {};
  for (const [login, role] of users) {
    const { rows } = await pool.query(
      `INSERT INTO users (login, password_hash, role, email, first_name, last_name, phone, address)
       VALUES ($1, $2, $3, $1, $4, $5, $6, $7)
       ON CONFLICT (login) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         role = EXCLUDED.role,
         email = EXCLUDED.email,
         first_name = COALESCE(users.first_name, EXCLUDED.first_name),
         last_name = COALESCE(users.last_name, EXCLUDED.last_name)
       RETURNING id`,
      [
        login,
        hash,
        role,
        role === 'admin' ? 'Админ' : role === 'analyst' ? 'Анна' : 'Иван',
        role === 'admin' ? 'Системы' : role === 'analyst' ? 'Аналитик' : 'Клиентов',
        '+375 (29) 000-00-00',
        'г. Минск, ул. Демонстрационная, 1',
      ],
    );
    userIds[role] = rows[0].id;
  }

  const apiKey = 'efa-demo-key-show-once-not-secret-in-prod';
  const apiHash = createHash('sha256').update(apiKey).digest('hex');
  const { rows: projects } = await pool.query(
    `INSERT INTO projects (user_id, domain, api_key_hash, status)
     VALUES ($1, 'localhost', $2, 'active')
     ON CONFLICT (api_key_hash) DO UPDATE SET status = 'active'
     RETURNING id`,
    [userIds.analyst, apiHash],
  );
  const projectId = projects[0].id;

  const products = [
    ['Наушники Aura', 4590, 25, 'Аудио', 'https://picsum.photos/seed/aura/400/400'],
    ['Клавиатура Nest', 7890, 15, 'Периферия', 'https://picsum.photos/seed/nest/400/400'],
    ['Мышь Orbit', 2490, 40, 'Периферия', 'https://picsum.photos/seed/orbit/400/400'],
    ['Монитор Lumen 27', 24990, 8, 'Мониторы', 'https://picsum.photos/seed/lumen/400/400'],
    ['Лампа Desk Soft', 3190, 30, 'Офис', 'https://picsum.photos/seed/desk/400/400'],
    ['Рюкзак Transit', 5690, 20, 'Аксессуары', 'https://picsum.photos/seed/transit/400/400'],
  ];
  await pool.query('DELETE FROM products WHERE project_id = $1', [projectId]);
  for (const [title, price, stock, category, image_url] of products) {
    await pool.query(
      `INSERT INTO products (project_id, title, price, stock, category, image_url)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [projectId, title, price, stock, category, image_url],
    );
  }

  // Демонстрационные сессии (is_demo = true)
  for (let i = 0; i < 12; i++) {
    const sid = randomUUID();
    const rage = i % 4;
    const dead = i % 3;
    const idleRatio = 0.1 + (i % 5) * 0.12;
    const fs = frictionScore({ rage_clicks: rage, dead_clicks: dead, idle_ratio: idleRatio });
    const outcome = i % 5 === 0 ? 'ordered' : 'abandoned';
    await pool.query(
      `INSERT INTO sessions (id, project_id, user_agent, device_type, started_at, ended_at, outcome, is_demo)
       VALUES ($1, $2, 'seed-demo', 'desktop', NOW() - ($3 || ' hours')::interval, NOW(), $4, TRUE)`,
      [sid, projectId, String(i * 3), outcome],
    );
    await pool.query(
      `INSERT INTO session_features (session_id, clicks, rage_clicks, dead_clicks, idle_ms, scroll_depth, mouse_path_px, field_revisits, funnel_step)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [sid, 10 + i, rage, dead, Math.round(idleRatio * 60000), Math.min(1, 0.3 + i * 0.05), 1200 + i * 80, i % 4, (i % 4) + 1],
    );
    const status = fs >= 0.7 ? 'critical' : 'scored';
    await pool.query(
      `INSERT INTO scoring_results (session_id, friction_score, p_abandon, model_version, status)
       VALUES ($1, $2, $3, '1.0.0-demo', $4)`,
      [sid, fs, Math.min(0.95, fs * 0.9 + 0.05), status],
    );
    const payload = {
      sessionId: sid,
      seq: 0,
      page: { url: '/checkout', viewportW: 1440, viewportH: 800, docW: 1440, docH: 2000 },
      events: [
        { type: 'pageview', t: 0, target: 'checkout', step: (i % 4) + 1 },
        { type: 'click', t: 100, x: 200 + i * 10, y: 400, target: 'button' },
        { type: 'rage_click', t: 200, x: 210, y: 410, target: 'button' },
        { type: 'scroll', t: 500, x: 0, y: 600, target: 'window' },
      ],
    };
    await pool.query(
      `INSERT INTO telemetry_batches (session_id, seq, payload) VALUES ($1, 0, $2::jsonb)`,
      [sid, JSON.stringify(payload)],
    );
  }

  console.log('Seed complete (демонстрационные данные).');
  console.log('Users (password Password123!):');
  console.log('  client@demo.local / analyst@demo.local / admin@demo.local');
  console.log('Demo project API key (also for local tracker):', apiKey);
  await pool.end();
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
