import pg from "pg";

const c = new pg.Client({
  connectionString: "postgresql://postgres:postgres@127.0.0.1:5432/efa",
});
await c.connect();
const r = await c.query(`
  SELECT s.id::text, COUNT(e.*)::int AS n,
         COUNT(*) FILTER (WHERE e.type IN ('rage_click','dead_click'))::int AS anomalies
  FROM sessions s
  LEFT JOIN events e ON e.session_id = s.id
  GROUP BY s.id
  ORDER BY n DESC
  LIMIT 8
`);
console.log(JSON.stringify(r.rows, null, 2));
const h = await c.query(`SELECT page_url, type, screenshot_path IS NOT NULL AS has_shot FROM heatmaps`);
console.log("HEAT", JSON.stringify(h.rows));
const pages = await c.query(`
  SELECT COALESCE(payload->'page'->>'url', payload->>'url') AS url, COUNT(*)::int
  FROM telemetry_batches
  GROUP BY 1
  ORDER BY 2 DESC
  LIMIT 12
`);
console.log("PAGES", JSON.stringify(pages.rows));
await c.end();
