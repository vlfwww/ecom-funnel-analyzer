import bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'node:crypto';
import dotenv from 'dotenv';
import { createPool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { frictionScore } from '../src/features.js';

dotenv.config();

const DEMO_PASSWORD = 'Password123!';

const CATALOG = [
  ['Наушники Aura', 4590, 25, 'Аудио', '/products/aura.svg'],
  ['Клавиатура Nest', 7890, 15, 'Периферия', '/products/nest.svg'],
  ['Мышь Orbit', 2490, 40, 'Периферия', '/products/orbit.svg'],
  ['Монитор Lumen 27', 24990, 8, 'Мониторы', '/products/lumen.svg'],
  ['Лампа Desk Soft', 3190, 30, 'Офис', '/products/desk.svg'],
  ['Рюкзак Transit', 5690, 20, 'Аксессуары', '/products/transit.svg'],
  ['Колонка Pulse', 6290, 18, 'Аудио', '/products/pulse.svg'],
  ['Веб-камера Frame', 3990, 22, 'Периферия', '/products/frame.svg'],
];

const PAGE_SHOTS = [
  ['/', '/heatmaps/real/home.png'],
  ['/catalog', '/heatmaps/real/catalog.png'],
  ['/cart', '/heatmaps/real/cart.png'],
  ['/checkout', '/heatmaps/real/checkout.png'],
  ['/orders', '/heatmaps/real/orders.png'],
  ['/profile', '/heatmaps/real/profile.png'],
];

function cluster(cx, cy, n, spread = 28) {
  const events = [{ type: 'pageview', t: 0, x: cx, y: 40, target: 'page' }];
  for (let i = 0; i < n; i += 1) {
    const x = Math.round(cx + Math.sin(i * 1.7) * spread);
    const y = Math.round(cy + Math.cos(i * 1.3) * spread * 0.55);
    const type = i % 17 === 0 ? 'rage_click' : i % 13 === 0 ? 'dead_click' : 'click';
    events.push({ type, t: 80 + i * 35, x, y, target: 'ui' });
  }
  return events;
}

const HEAT_PAGES = [
  { url: '/', docW: 1440, docH: 900, spots: [[90, 546, 40], [236, 40, 16]] },
  { url: '/catalog', docW: 1440, docH: 900, spots: [[186, 521, 28], [542, 521, 32], [898, 521, 26], [1254, 521, 30]] },
  { url: '/cart', docW: 1440, docH: 900, spots: [[212, 278, 14], [212, 371, 14], [212, 464, 12], [1284, 330, 36]] },
  { url: '/checkout', docW: 1440, docH: 980, spots: [[558, 598, 14], [558, 681, 16], [558, 765, 16], [255, 840, 32]] },
  { url: '/orders', docW: 1440, docH: 1100, spots: [[720, 284, 16], [720, 443, 14], [720, 602, 14], [720, 761, 12], [720, 919, 12]] },
  { url: '/profile', docW: 1440, docH: 900, spots: [[394, 411, 12], [684, 768, 20], [1092, 768, 14]] },
];

async function upsertCatalog(pool, projectId) {
  for (const [title, price, stock, category, image_url] of CATALOG) {
    const { rows } = await pool.query(
      `SELECT id FROM products WHERE project_id = $1 AND title = $2 AND archived_at IS NULL LIMIT 1`,
      [projectId, title],
    );
    if (rows[0]) {
      await pool.query(
        `UPDATE products SET price = $2, stock = GREATEST(stock, $3), category = $4, image_url = $5 WHERE id = $1`,
        [rows[0].id, price, stock, category, image_url],
      );
    } else {
      await pool.query(
        `INSERT INTO products (project_id, title, price, stock, category, image_url)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [projectId, title, price, stock, category, image_url],
      );
    }
  }
  await pool.query(
    `UPDATE products SET image_url = '/products/aura.svg'
     WHERE project_id = $1 AND (image_url = '' OR image_url ILIKE '%picsum%' OR image_url ILIKE '%unsplash%')`,
    [projectId],
  );
}

async function ensureOrders(pool, projectId, clientId) {
  const { rows: existing } = await pool.query(
    `SELECT count(*)::int AS n FROM orders WHERE user_id = $1`,
    [clientId],
  );
  if (existing[0].n > 0) return;
  const { rows: products } = await pool.query(
    `SELECT id, title, price FROM products WHERE project_id = $1 AND archived_at IS NULL ORDER BY id`,
    [projectId],
  );
  const byTitle = Object.fromEntries(products.map((p) => [p.title, p]));
  const baskets = [
    { status: 'delivered', items: ['Наушники Aura', 'Мышь Orbit'], name: 'Иван Клиентов' },
    { status: 'shipped', items: ['Клавиатура Nest'], name: 'Иван Клиентов' },
    { status: 'confirmed', items: ['Лампа Desk Soft', 'Рюкзак Transit'], name: 'Иван Клиентов' },
    { status: 'new', items: ['Колонка Pulse'], name: 'Иван Клиентов' },
    { status: 'cancelled', items: ['Веб-камера Frame'], name: 'Иван Клиентов' },
  ];
  for (let i = 0; i < baskets.length; i += 1) {
    const basket = baskets[i];
    const lines = basket.items.map((title) => byTitle[title]).filter(Boolean);
    if (!lines.length) continue;
    const sid = randomUUID();
    await pool.query(
      `INSERT INTO sessions (id, project_id, user_id, user_agent, device_type, started_at, ended_at, outcome, is_demo)
       VALUES ($1,$2,$3,'order-demo','desktop', NOW() - ($4 || ' days')::interval, NOW(), 'ordered', TRUE)`,
      [sid, projectId, clientId, String(i + 1)],
    );
    const total = lines.reduce((sum, line) => sum + Number(line.price), 0);
    const { rows } = await pool.query(
      `INSERT INTO orders (session_id, user_id, total, status, customer_name, phone, address, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7, NOW() - ($8 || ' days')::interval)
       RETURNING id`,
      [
        sid,
        clientId,
        total,
        basket.status,
        basket.name,
        '+375 (29) 111-22-33',
        'г. Минск, ул. Демонстрационная, 1',
        String(i + 1),
      ],
    );
    for (const line of lines) {
      await pool.query(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES ($1,$2,1,$3)`,
        [rows[0].id, line.id, line.price],
      );
    }
    await pool.query(
      `INSERT INTO order_status_history (order_id, status, changed_by) VALUES ($1,$2,$3)`,
      [rows[0].id, basket.status, clientId],
    );
  }
}

async function ensureReviewAlerts(pool) {
  await pool.query(
    `INSERT INTO scoring_alerts (session_id, kind, message)
     SELECT sr.session_id, 'review', 'Сессия поставлена в очередь разбора: высокий риск отказа.'
     FROM scoring_results sr
     WHERE sr.status = 'critical' OR sr.p_abandon > 0.75 OR sr.friction_score >= 0.7
     ON CONFLICT (session_id, kind) DO NOTHING`,
  );
  await pool.query(
    `INSERT INTO scoring_alerts (session_id, kind, message)
     SELECT sr.session_id, 'rescore', 'Модель недоступна. Сохранён индекс затруднений, повторный скоринг уже в очереди.'
     FROM scoring_results sr
     WHERE sr.status = 'fallback'
     ON CONFLICT (session_id, kind) DO NOTHING`,
  );
}

async function ensureMlFeatures(pool) {
  await pool.query(
    `UPDATE scoring_results sr
     SET ml_features = jsonb_build_object(
       'clicks_per_min', sf.clicks,
       'rage_clicks', sf.rage_clicks,
       'dead_clicks', sf.dead_clicks,
       'idle_ratio', LEAST(1, sf.idle_ms / 60000.0),
       'scroll_depth', sf.scroll_depth,
       'mouse_path_per_s', sf.mouse_path_px / 60.0,
       'field_revisits', sf.field_revisits,
       'funnel_step', sf.funnel_step
     )
     FROM session_features sf
     WHERE sf.session_id = sr.session_id
       AND sr.ml_features IS NULL`,
  );
}

async function ensureHeatmap(pool, projectId) {
  await pool.query(
    `DELETE FROM sessions WHERE project_id = $1 AND user_agent = 'heatmap-demo'`,
    [projectId],
  );
  for (const page of HEAT_PAGES) {
    const events = page.spots.flatMap(([x, y, n]) => cluster(x, y, n));
    const sid = randomUUID();
    await pool.query(
      `INSERT INTO sessions (id, project_id, user_agent, device_type, started_at, ended_at, outcome, is_demo)
       VALUES ($1,$2,'heatmap-demo','desktop', NOW() - INTERVAL '2 hours', NOW(), 'abandoned', TRUE)`,
      [sid, projectId],
    );
    await pool.query(
      `INSERT INTO telemetry_batches (session_id, seq, payload) VALUES ($1, 0, $2::jsonb)`,
      [sid, JSON.stringify({
        sessionId: sid,
        seq: 0,
        page: { url: page.url, viewportW: page.docW, viewportH: page.docH, docW: page.docW, docH: page.docH },
        events,
      })],
    );
  }
  for (const [url, shot] of PAGE_SHOTS) {
    const { rows } = await pool.query(
      `SELECT id FROM heatmaps WHERE project_id = $1 AND page_url = $2 LIMIT 1`,
      [projectId, url],
    );
    if (rows[0]) {
      await pool.query(`UPDATE heatmaps SET screenshot_path = $2 WHERE id = $1`, [rows[0].id, shot]);
    } else {
      await pool.query(
        `INSERT INTO heatmaps (project_id, page_url, type, screenshot_path) VALUES ($1,$2,'click',$3)`,
        [projectId, url, shot],
      );
    }
  }
}

async function demoProjectId(pool, analystId) {
  const { rows } = await pool.query(
    `SELECT id FROM projects WHERE domain = 'localhost' ORDER BY id LIMIT 1`,
  );
  if (rows[0]) return rows[0].id;
  const apiHash = createHash('sha256').update('efa-demo-key-show-once-not-secret-in-prod').digest('hex');
  const created = await pool.query(
    `INSERT INTO projects (user_id, domain, api_key_hash, status)
     VALUES ($1, 'localhost', $2, 'active')
     ON CONFLICT (api_key_hash) DO UPDATE SET status = 'active'
     RETURNING id`,
    [analystId, apiHash],
  );
  return created.rows[0].id;
}

async function seed() {
  const pool = createPool();
  await migrate(pool);

  const { rows: existingUsers } = await pool.query(
    `SELECT 1 FROM users WHERE login = 'admin@demo.local' LIMIT 1`,
  );
  if (existingUsers.length) {
    const { rows: users } = await pool.query(
      `SELECT id, role FROM users WHERE login IN ('client@demo.local', 'analyst@demo.local', 'admin@demo.local')`,
    );
    const clientId = users.find((u) => u.role === 'client')?.id;
    const analystId = users.find((u) => u.role === 'analyst')?.id;
    if (analystId) {
      const projectId = await demoProjectId(pool, analystId);
      await upsertCatalog(pool, projectId);
      if (clientId) await ensureOrders(pool, projectId, clientId);
      await ensureHeatmap(pool, projectId);
    }
    await ensureMlFeatures(pool);
    await ensureReviewAlerts(pool);
    console.log('Demo catalog, orders and heatmaps refreshed');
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

  await upsertCatalog(pool, projectId);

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

  await ensureOrders(pool, projectId, userIds.client);
  await ensureHeatmap(pool, projectId);
  await ensureMlFeatures(pool);
  await ensureReviewAlerts(pool);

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
