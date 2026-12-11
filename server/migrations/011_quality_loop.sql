-- Фидбек для дообучения, автодействия после скоринга, отчёты, состояние воркера.
ALTER TABLE scoring_results ADD COLUMN IF NOT EXISTS ml_features JSONB;

CREATE TABLE IF NOT EXISTS session_feedback (
  id BIGSERIAL PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  user_id BIGINT REFERENCES users (id) ON DELETE SET NULL,
  label SMALLINT NOT NULL CHECK (label IN (0, 1)),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS session_feedback_session_idx ON session_feedback (session_id, created_at DESC);

CREATE TABLE IF NOT EXISTS scoring_alerts (
  id BIGSERIAL PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, kind)
);

CREATE TABLE IF NOT EXISTS anomaly_events (
  id BIGSERIAL PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  score REAL NOT NULL,
  reasons JSONB NOT NULL,
  action TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS anomaly_events_session_idx ON anomaly_events (session_id, created_at DESC);

CREATE TABLE IF NOT EXISTS report_templates (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  sections JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id BIGSERIAL PRIMARY KEY,
  template_id TEXT NOT NULL REFERENCES report_templates (id),
  title TEXT NOT NULL,
  params JSONB NOT NULL,
  summary TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_by BIGINT REFERENCES users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS runtime_stats (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO report_templates (id, title, description, sections) VALUES
  ('kpi', 'Сводка KPI', 'Сессии, индекс затруднений, вероятность отказа и распределение статусов', '["kpi","distribution","conclusions"]'),
  ('friction', 'Проблемные сессии', 'Сессии с высоким индексом и автоматические предупреждения', '["kpi","alerts","sessions","conclusions"]'),
  ('economics', 'Экономический эффект', 'Оценка выручки, которую можно вернуть, убрав барьеры воронки', '["economics","conclusions"]')
ON CONFLICT (id) DO NOTHING;
