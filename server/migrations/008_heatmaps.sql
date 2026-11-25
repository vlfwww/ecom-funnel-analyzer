-- Метаданные снимков страниц для тепловых карт
CREATE TABLE IF NOT EXISTS heatmaps (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  page_url TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'click' CHECK (type IN ('click', 'move', 'scroll')),
  screenshot_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS heatmaps_project_page_idx
  ON heatmaps (project_id, page_url);
