import dotenv from 'dotenv';
import { createPool } from './db/pool.js';
import { migrate } from './db/migrate.js';
import { createApp } from './app.js';

dotenv.config();

const secret = process.env.JWT_ACCESS_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) {
  console.error('Set JWT_ACCESS_SECRET to a random value of at least 32 bytes');
  process.exit(1);
}

const pool = createPool();
const app = createApp({ pool });
const PORT = Number(process.env.PORT || 5000);

await migrate(pool);
app.listen(PORT, () => {
  console.log(`EFA server listening on http://127.0.0.1:${PORT}`);
});
