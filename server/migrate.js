const fs = require("node:fs/promises");
const path = require("node:path");
const pool = require("./config/db");

const runMigrations = async () => {
  const directory = path.join(__dirname, "migrations");
  const files = (await fs.readdir(directory))
    .filter((file) => /^\d+_.+\.sql$/.test(file))
    .sort();

  await pool.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name TEXT PRIMARY KEY,
       applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
     )`,
  );

  for (const file of files) {
    const alreadyApplied = await pool.query(
      "SELECT 1 FROM schema_migrations WHERE name = $1",
      [file],
    );
    if (alreadyApplied.rowCount) continue;

    const sql = await fs.readFile(path.join(directory, file), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [
        file,
      ]);
      await client.query("COMMIT");
      console.log(`Applied migration ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
};

runMigrations()
  .catch((error) => {
    console.error("Database migrations failed:", error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
