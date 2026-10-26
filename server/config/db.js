const { Pool } = require("pg");
const fs = require("node:fs");
require("dotenv").config();

const normalizeDbHost = (host) => {
  if (!host) return "127.0.0.1";
  const trimmedHost = host.trim();
  if (["localhost", "::1", "[::1]"].includes(trimmedHost)) {
    return "127.0.0.1";
  }
  return trimmedHost;
};

const ssl = process.env.DB_SSL === "true"
  ? {
      rejectUnauthorized: true,
      ...(process.env.DB_SSL_CA
        ? { ca: fs.readFileSync(process.env.DB_SSL_CA, "utf8") }
        : {}),
    }
  : undefined;

const pool = new Pool({
  user: process.env.DB_USER,
  host: normalizeDbHost(process.env.DB_HOST),
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT || 5432),
  ssl,
});

module.exports = pool;
