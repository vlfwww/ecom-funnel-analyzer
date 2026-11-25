-- Сессии поведения пользователей (создаёт трекер)
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  user_agent TEXT,
  device_type TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  outcome TEXT NOT NULL DEFAULT 'active'
    CHECK (outcome IN ('active', 'ordered', 'abandoned')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  user_id BIGINT REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS sessions_project_started_idx
  ON sessions (project_id, started_at DESC);
