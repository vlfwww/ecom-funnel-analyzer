import fs from "fs";

const x = fs.readFileSync(
  "d:/ucheba/4 курс/КП/ecom-funnel-analyzer/_docx_work/extract/live-now/from-docx.xml",
  "utf8"
);
const keys = [
  "двенадцати таблиц",
  "order_status_history",
  "История смены статуса заказа",
  "Месячное секционирование не используется",
  "ON DELETE RESTRICT",
  "archived_at",
  "PostgreSQL 16",
  'cx="5832000"',
  "одиннадцать таблиц",
  "секционирование по месяцам",
  "field_revisits",
  "importances JSONB",
];
for (const k of keys) console.log((x.includes(k) ? "YES" : "NO "), k);
