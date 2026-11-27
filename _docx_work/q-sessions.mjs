import pg from "pg";

const c = new pg.Client({
  connectionString: "postgresql://postgres:postgres@127.0.0.1:5432/efa",
});
await c.connect();
const cols = await c.query(
  "SELECT column_name FROM information_schema.columns WHERE table_name = 'sessions' ORDER BY ordinal_position",
);
console.log(cols.rows.map((x) => x.column_name).join(","));
const r = await c.query("SELECT id::text FROM sessions LIMIT 8");
console.log(JSON.stringify(r.rows));
await c.end();
