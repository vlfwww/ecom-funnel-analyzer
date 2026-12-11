import { appendAnalyticsFilters } from '../domain/filters.js';
import { economicEffect } from '../domain/economics.js';

function conclusions({ kpi, economics, alerts }) {
  const lines = [];
  if (kpi) {
    lines.push(`В выборке ${kpi.sessions} сессий, средний индекс затруднений ${kpi.avg_friction_100}.`);
    if (kpi.avg_p_abandon != null) {
      lines.push(`Средняя вероятность отказа ${Math.round(kpi.avg_p_abandon * 100)}%.`);
    }
  }
  if (economics && economics.extra_revenue > 0) {
    lines.push(`Если снять барьеры у критических сессий, оценка дополнительной выручки ${economics.extra_revenue} Br.`);
  } else if (economics) {
    lines.push('Дополнительная выручка по текущей выборке не выделяется: мало критических сессий или нет заказов для среднего чека.');
  }
  if (alerts?.length) lines.push(`Автоматически поставлено в разбор: ${alerts.length}.`);
  if (!lines.length) lines.push('Недостаточно данных для вывода.');
  return lines.join(' ');
}

export function createReportController({ pool }) {
  return {
    async templates(_req, res) {
      const { rows } = await pool.query('SELECT id, title, description, sections FROM report_templates ORDER BY id');
      return res.json({ templates: rows });
    },

    async list(_req, res) {
      const { rows } = await pool.query(
        `SELECT id, template_id, title, summary, created_at FROM reports ORDER BY created_at DESC LIMIT 30`,
      );
      return res.json({ reports: rows });
    },

    async create(req, res) {
      const templateId = String(req.body?.template_id || '');
      const { rows: templates } = await pool.query('SELECT * FROM report_templates WHERE id = $1', [templateId]);
      const template = templates[0];
      if (!template) return res.status(400).json({ error: 'unknown_template' });

      const projectId = req.body?.project_id ? Number(req.body.project_id) : null;
      const status = req.body?.status || null;
      const params = [];
      const where = ['1=1'];
      if (projectId) {
        params.push(projectId);
        where.push(`s.project_id = $${params.length}`);
      }
      appendAnalyticsFilters(where, params, { status, device: req.body?.device || null });
      const w = where.join(' AND ');

      const kpiRes = await pool.query(
        `SELECT count(*)::int AS sessions,
                COALESCE(AVG(sr.friction_score), 0)::float AS avg_friction,
                count(*) FILTER (WHERE COALESCE(sr.friction_score, 0) >= 0.5)::int AS frustrated,
                COALESCE(AVG(sr.p_abandon) FILTER (WHERE sr.p_abandon IS NOT NULL), 0)::float AS avg_p_abandon
         FROM sessions s
         LEFT JOIN scoring_results sr ON sr.session_id = s.id
         WHERE ${w}`,
        params,
      );
      const k = kpiRes.rows[0];
      const kpi = {
        sessions: k.sessions,
        avg_friction_100: Math.round(k.avg_friction * 100),
        frustrated: k.frustrated,
        avg_p_abandon: k.avg_p_abandon,
      };

      const econ = await economicsQuery(pool, projectId);
      const alerts = await pool.query(
        `SELECT a.session_id, a.kind, a.message, a.created_at
         FROM scoring_alerts a
         JOIN sessions s ON s.id = a.session_id
         WHERE ${projectId ? 's.project_id = $1' : '1=1'}
         ORDER BY a.created_at DESC LIMIT 8`,
        projectId ? [projectId] : [],
      );
      const sessions = await pool.query(
        `SELECT s.id, sr.friction_score, sr.p_abandon, sr.status
         FROM sessions s
         LEFT JOIN scoring_results sr ON sr.session_id = s.id
         WHERE ${w}
         ORDER BY COALESCE(sr.friction_score, 0) DESC
         LIMIT 12`,
        params,
      );
      const sessionRows = sessions.rows.map((r) => ({
        id: r.id,
        friction_score_100: r.friction_score == null ? null : Math.round(Number(r.friction_score) * 100),
        p_abandon: r.p_abandon,
        status: r.status,
        status_label: r.status,
      }));
      const distribution = await pool.query(
        `SELECT
           count(*) FILTER (WHERE sr.status = 'fallback')::int AS fallback,
           count(*) FILTER (WHERE sr.status = 'critical' OR COALESCE(sr.friction_score,0) >= 0.7)::int AS critical,
           count(*) FILTER (WHERE COALESCE(sr.friction_score,0) >= 0.5 AND COALESCE(sr.friction_score,0) < 0.7 AND COALESCE(sr.status,'') <> 'fallback')::int AS problem,
           count(*) FILTER (WHERE COALESCE(sr.friction_score,0) < 0.5 AND COALESCE(sr.status,'') NOT IN ('fallback','critical'))::int AS normal
         FROM sessions s
         LEFT JOIN scoring_results sr ON sr.session_id = s.id
         WHERE ${w}`,
        params,
      );
      const dynamics = await pool.query(
        `SELECT date_trunc('day', s.started_at)::date AS day,
                count(*)::int AS sessions
         FROM sessions s
         LEFT JOIN scoring_results sr ON sr.session_id = s.id
         WHERE ${w}
         GROUP BY 1
         ORDER BY 1`,
        params,
      );
      const dist = distribution.rows[0] || {};
      const charts = {
        distribution: [
          { label: 'Норма', value: dist.normal || 0, color: '#3db59c' },
          { label: 'Проблема', value: dist.problem || 0, color: '#d4a017' },
          { label: 'Критично', value: dist.critical || 0, color: '#c4534e' },
          { label: 'Резервный расчёт', value: dist.fallback || 0, color: '#7d8a84' },
        ],
        dynamics: dynamics.rows.slice(-10).map((row) => ({
          label: new Date(row.day).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }),
          value: row.sessions,
          color: '#187a68',
        })),
      };

      const payload = { kpi, economics: econ, alerts: alerts.rows, sessions: sessionRows, charts };
      const summary = conclusions({ kpi, economics: econ, alerts: alerts.rows });
      const title = req.body?.title || template.title;
      const inserted = await pool.query(
        `INSERT INTO reports (template_id, title, params, summary, payload, created_by)
         VALUES ($1,$2,$3::jsonb,$4,$5::jsonb,$6) RETURNING id, created_at`,
        [templateId, title, JSON.stringify({ project_id: projectId, status }), summary, JSON.stringify(payload), req.user?.id || null],
      );
      return res.status(201).json({
        report: { id: inserted.rows[0].id, title, summary, template_id: templateId, created_at: inserted.rows[0].created_at },
      });
    },
  };
}

async function economicsQuery(pool, projectId) {
  const params = [];
  let projectSql = '';
  if (projectId) {
    params.push(projectId);
    projectSql = `WHERE s.project_id = $1`;
  }
  const { rows } = await pool.query(
    `SELECT
       count(DISTINCT s.id)::int AS sessions,
       count(DISTINCT o.id)::int AS orders,
       COALESCE(sum(o.total), 0)::float AS revenue,
       count(DISTINCT s.id) FILTER (
         WHERE sr.status = 'critical' OR COALESCE(sr.friction_score, 0) >= 0.7
       )::int AS critical
     FROM sessions s
     LEFT JOIN scoring_results sr ON sr.session_id = s.id
     LEFT JOIN orders o ON o.session_id = s.id AND o.status <> 'cancelled'
     ${projectSql}`,
    params,
  );
  return economicEffect(rows[0]);
}

export { economicsQuery };
