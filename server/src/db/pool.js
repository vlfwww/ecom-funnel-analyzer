import pg from 'pg';

const { Pool } = pg;

/** @param {import('pg').PoolConfig} [overrides] */
export function createPool(overrides = {}) {
  if (overrides.connectionString || process.env.DATABASE_URL || process.env.TEST_DATABASE_URL) {
    return new Pool({
      connectionString:
        overrides.connectionString ||
        process.env.DATABASE_URL ||
        process.env.TEST_DATABASE_URL,
      ...overrides,
    });
  }
  return new Pool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'efa',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    ...overrides,
  });
}
