import dotenv from 'dotenv';
import { createPool } from '../src/db/pool.js';

dotenv.config();

/** Удаление пакетов телеметрии старше 90 дней (агрегаты сохраняются). */
async function main() {
  const pool = createPool();
  const { rowCount } = await pool.query(
    `DELETE FROM telemetry_batches WHERE received_at < NOW() - INTERVAL '90 days'`,
  );
  console.log(`Deleted ${rowCount} telemetry batches older than 90 days`);
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
