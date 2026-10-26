CREATE TABLE IF NOT EXISTS telemetry (
  id BIGSERIAL PRIMARY KEY,
  session_uuid TEXT NOT NULL REFERENCES sessions (session_uuid) ON DELETE CASCADE,
  events JSONB NOT NULL CHECK (jsonb_typeof(events) = 'array'),
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS telemetry_session_uuid_received_at_idx
  ON telemetry (session_uuid, received_at);
