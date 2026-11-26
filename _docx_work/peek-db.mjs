import pg from "../server/node_modules/pg/lib/index.js";

const pool = new pg.Pool({
  host: "127.0.0.1",
  port: 5432,
  database: "efa",
  user: "postgres",
  password: "postgres",
});

const q = async (sql) => {
  const r = await pool.query(sql);
  console.log("\n--", sql.split("\n")[0]);
  console.log(JSON.stringify(r.rows, null, 2).slice(0, 4000));
};

await q(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`);
await q(`SELECT id, domain, status FROM projects ORDER BY id`);
await q(`SELECT id, login, role FROM users ORDER BY id`);
await q(`SELECT id, project_id, outcome, is_demo, started_at FROM sessions ORDER BY started_at DESC LIMIT 15`);
await q(`SELECT column_name FROM information_schema.columns WHERE table_name = 'events' ORDER BY ordinal_position`);
await q(`SELECT session_id, COUNT(*)::int AS n FROM events GROUP BY session_id ORDER BY n DESC LIMIT 5`);
await q(`SELECT page_url, screenshot_path IS NOT NULL AS has_shot, left(coalesce(screenshot_path,''), 80) AS shot FROM heatmaps ORDER BY page_url`);
await pool.end();
