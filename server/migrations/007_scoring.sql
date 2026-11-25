-- Признаки сессии, результаты скоринга и очередь заданий
CREATE TABLE IF NOT EXISTS session_features (
  session_id UUID PRIMARY KEY REFERENCES sessions (id) ON DELETE CASCADE,
  clicks INTEGER NOT NULL DEFAULT 0,
  rage_clicks INTEGER NOT NULL DEFAULT 0,
  dead_clicks INTEGER NOT NULL DEFAULT 0,
  idle_ms INTEGER NOT NULL DEFAULT 0,
  scroll_depth REAL NOT NULL DEFAULT 0 CHECK (scroll_depth >= 0 AND scroll_depth <= 1),
  mouse_path_px REAL NOT NULL DEFAULT 0,
  field_revisits INTEGER NOT NULL DEFAULT 0,
  funnel_step SMALLINT NOT NULL DEFAULT 1 CHECK (funnel_step BETWEEN 1 AND 4),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scoring_results (
  id BIGSERIAL PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  friction_score REAL NOT NULL CHECK (friction_score >= 0 AND friction_score <= 1),
  p_abandon REAL CHECK (p_abandon IS NULL OR (p_abandon >= 0 AND p_abandon <= 1)),
  model_version TEXT,
  status TEXT NOT NULL CHECK (status IN ('scored', 'fallback', 'critical')),
  scored_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  importances JSONB
);

CREATE UNIQUE INDEX IF NOT EXISTS scoring_results_session_id_uidx
  ON scoring_results (session_id);
CREATE INDEX IF NOT EXISTS scoring_results_friction_score_idx
  ON scoring_results (friction_score DESC);

CREATE TABLE IF NOT EXISTS scoring_jobs (
  id BIGSERIAL PRIMARY KEY,
  session_id UUID NOT NULL UNIQUE REFERENCES sessions (id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending', 'processing', 'done', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS scoring_jobs_next_attempt_idx
  ON scoring_jobs (next_attempt_at)
  WHERE state IN ('pending', 'failed');
