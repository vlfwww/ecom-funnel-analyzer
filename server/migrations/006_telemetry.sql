-- Пакеты телеметрии (JSONB). Срок хранения 90 дней (см. scripts/retention.js).
-- UNIQUE (session_id, seq) обеспечивает идемпотентность приёма.
-- Примечание: месячное секционирование в PostgreSQL требует включения
-- ключа партиции в UNIQUE; для контракта идемпотентности оставлен обычный UNIQUE.
CREATE TABLE IF NOT EXISTS telemetry_batches (
  id BIGSERIAL PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  seq INTEGER NOT NULL CHECK (seq >= 0),
  payload JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, seq)
);

CREATE INDEX IF NOT EXISTS telemetry_batches_payload_gin
  ON telemetry_batches USING GIN (payload);
CREATE INDEX IF NOT EXISTS telemetry_batches_session_id_idx
  ON telemetry_batches (session_id);
CREATE INDEX IF NOT EXISTS telemetry_batches_received_at_idx
  ON telemetry_batches (received_at);

-- Представление событий поверх jsonb_array_elements (не отдельная таблица)
CREATE OR REPLACE VIEW events AS
SELECT
  tb.session_id,
  (e->>'type') AS type,
  COALESCE((e->>'t')::double precision, 0) AS ts,
  (e->>'x')::double precision AS x,
  (e->>'y')::double precision AS y,
  COALESCE(e->>'target', e->>'field') AS target
FROM telemetry_batches tb
CROSS JOIN LATERAL jsonb_array_elements(tb.payload->'events') AS e;
