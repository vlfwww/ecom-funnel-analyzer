import { normalize } from '../heatmap.js';
import { appendAnalyticsFilters } from '../domain/filters.js';

const STATUS_LABEL = {
  normal: 'Норма',
  problem: 'Проблемная',
  critical: 'Критическая проблема UX',
  fallback: 'Резервный расчёт',
};

function deriveUiStatus(row) {
  if (row.result_status === 'fallback') return 'fallback';
  if (row.result_status === 'critical') return 'critical';
  const fs = Number(row.friction_score ?? 0);
  if (fs >= 0.7) return 'critical';
  if (fs >= 0.5) return 'problem';
  return 'normal';
}

export function createSessionController({ pool }) {
  return {
    async listByProject(req, res) {
      const projectId = Number(req.params.id);
      const from = req.query.from || null;
      const to = req.query.to || null;
      const minFs = req.query.min_fs != null ? Number(req.query.min_fs) : null;
      const q = String(req.query.q || '').trim();
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
      const offset = (page - 1) * limit;
      const sort = String(req.query.sort || 'fs_desc');

      const params = [projectId];
      const where = ['s.project_id = $1'];
      if (from) {
        params.push(from);
        where.push(`s.started_at >= $${params.length}`);
      }
      if (to) {
        params.push(to);
        where.push(`s.started_at <= $${params.length}`);
      }
      if (minFs != null && !Number.isNaN(minFs)) {
        params.push(minFs);
        where.push(`COALESCE(sr.friction_score, 0) >= $${params.length}`);
      }
      appendAnalyticsFilters(where, params, {
        status: req.query.status || null,
        device: req.query.device || null,
      });
      if (q) {
        // В таблице показывается короткий префикс (8 hex) — ищем по нему,
        // а при длинном запросе (вставка полного UUID) — по всему id без дефисов.
        const needle = q.replace(/-/g, '').toLowerCase();
        const compact = `replace(s.id::text, '-', '')`;
        if (needle.length <= 8) {
          params.push(`%${needle}%`);
          where.push(`left(${compact}, 8) ILIKE $${params.length}`);
        } else {
          params.push(`%${needle}%`);
          where.push(`${compact} ILIKE $${params.length}`);
        }
      }

      const order =
        sort === 'fs_asc' ? 'COALESCE(sr.friction_score, 0) ASC' :
        sort === 'date_asc' ? 's.started_at ASC' :
        sort === 'date_desc' ? 's.started_at DESC' :
        'COALESCE(sr.friction_score, 0) DESC';

      const whereSql = where.join(' AND ');
      const countRes = await pool.query(
        `SELECT count(*)::int AS n
         FROM sessions s
         LEFT JOIN scoring_results sr ON sr.session_id = s.id
         WHERE ${whereSql}`,
        params,
      );
      params.push(limit, offset);
      const { rows } = await pool.query(
        `SELECT s.id, s.started_at, s.ended_at, s.outcome, s.device_type, s.is_demo,
                sf.clicks, sf.rage_clicks, sf.dead_clicks, sf.scroll_depth, sf.idle_ms, sf.funnel_step,
                sr.friction_score, sr.p_abandon, sr.status AS result_status, sr.model_version, sr.scored_at
         FROM sessions s
         LEFT JOIN session_features sf ON sf.session_id = s.id
         LEFT JOIN scoring_results sr ON sr.session_id = s.id
         WHERE ${whereSql}
         ORDER BY ${order}
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );

      const items = rows.map((r) => {
        const ui = deriveUiStatus(r);
        return {
          ...r,
          friction_score_100: r.friction_score != null ? Math.round(Number(r.friction_score) * 100) : null,
          status: ui,
          status_label: STATUS_LABEL[ui],
        };
      });

      return res.json({ items, page, limit, total: countRes.rows[0].n });
    },

    async getOne(req, res) {
      const id = req.params.id;
      const { rows } = await pool.query(
        `SELECT s.*, sf.*, sr.friction_score, sr.p_abandon, sr.status AS result_status,
                sr.model_version, sr.importances, sr.scored_at
         FROM sessions s
         LEFT JOIN session_features sf ON sf.session_id = s.id
         LEFT JOIN scoring_results sr ON sr.session_id = s.id
         WHERE s.id = $1`,
        [id],
      );
      if (!rows[0]) return res.status(404).json({ error: 'not_found' });
      const r = rows[0];
      const ui = deriveUiStatus(r);
      return res.json({
        session: {
          ...r,
          friction_score_100: r.friction_score != null ? Math.round(Number(r.friction_score) * 100) : null,
          status: ui,
          status_label: STATUS_LABEL[ui],
        },
      });
    },

    async events(req, res) {
      const id = req.params.id;
      const { rows } = await pool.query(
        `SELECT type, ts, x, y, target
         FROM events WHERE session_id = $1
         ORDER BY ts ASC
         LIMIT 20000`,
        [id],
      );
      return res.json({ events: rows });
    },

    async heatmap(req, res) {
      const projectId = Number(req.params.id);
      const pageUrl = String(req.query.page || '/');
      // Берём клики только из батчей этой страницы (не JOIN events×все батчи сессии).
      const { rows } = await pool.query(
        `SELECT
           (e->>'x')::double precision AS x,
           (e->>'y')::double precision AS y,
           tb.payload->'page' AS page
         FROM telemetry_batches tb
         JOIN sessions s ON s.id = tb.session_id
         CROSS JOIN LATERAL jsonb_array_elements(tb.payload->'events') AS e
         WHERE s.project_id = $1
           AND COALESCE(tb.payload->'page'->>'url', '/') = $2
           AND (e->>'type') IN ('click', 'rage_click', 'dead_click')
           AND e->>'x' IS NOT NULL
           AND e->>'y' IS NOT NULL
         LIMIT 5000`,
        [projectId, pageUrl],
      );
      const shot = await pool.query(
        `SELECT screenshot_path FROM heatmaps
         WHERE project_id = $1 AND page_url = $2
         ORDER BY created_at DESC LIMIT 1`,
        [projectId, pageUrl],
      );
      const screenshot = shot.rows[0]?.screenshot_path || null;
      if (!rows.length) {
        return res.json({
          points: [],
          empty: true,
          screenshot,
          page: { docW: 1440, docH: 900, url: pageUrl },
          message: 'нет данных',
        });
      }
      const samples = rows.map((r) => {
        const page = r.page || {};
        return {
          x: Number(r.x),
          y: Number(r.y),
          docW: Number(page.docW) || 1440,
          docH: Number(page.docH) || 2000,
          page,
        };
      });
      const sizeCounts = new Map();
      for (const sample of samples) {
        const key = `${sample.docW}x${sample.docH}`;
        sizeCounts.set(key, (sizeCounts.get(key) || 0) + 1);
      }
      let dominant = samples[0];
      let dominantCount = 0;
      for (const sample of samples) {
        const count = sizeCounts.get(`${sample.docW}x${sample.docH}`);
        if (count > dominantCount) {
          dominant = sample;
          dominantCount = count;
        }
      }
      const norm = samples.map((sample) => normalize(sample, sample));
      const sigma = 0.045;
      const weights = norm.map((point) =>
        norm.reduce(
          (sum, other) =>
            sum +
            Math.exp(
              -((point.xn - other.xn) ** 2 + (point.yn - other.yn) ** 2) /
                (2 * sigma * sigma),
            ),
          0,
        ),
      );
      const maxI = Math.max(...weights, 1e-9);
      const points = norm.map((point, index) => ({
        x: Math.round(point.xn * 1000) / 1000,
        y: Math.round(point.yn * 1000) / 1000,
        value: weights[index] / maxI,
      }));
      const doc = dominant.page || {};
      const docW = dominant.docW;
      const docH = dominant.docH;
      return res.json({
        points,
        empty: false,
        screenshot,
        page: { ...doc, docW, docH, url: pageUrl },
      });
    },
  };
}
