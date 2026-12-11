import { appendAnalyticsFilters } from '../domain/filters.js';

export function createAnalyticsController({ pool }) {
  return {
    async summary(req, res) {
      const projectId = req.query.project_id ? Number(req.query.project_id) : null;
      const from = req.query.from || null;
      const to = req.query.to || null;
      const params = [];
      const where = ['1=1'];
      if (projectId) {
        params.push(projectId);
        where.push(`s.project_id = $${params.length}`);
      }
      if (from) {
        params.push(from);
        where.push(`s.started_at >= $${params.length}`);
      }
      if (to) {
        params.push(to);
        where.push(`s.started_at <= $${params.length}`);
      }
      appendAnalyticsFilters(where, params, {
        status: req.query.status || null,
        device: req.query.device || null,
      });
      const w = where.join(' AND ');

      const kpi = await pool.query(
        `SELECT
           count(*)::int AS sessions,
           COALESCE(AVG(sr.friction_score), 0)::float AS avg_friction,
           count(*) FILTER (WHERE COALESCE(sr.friction_score, 0) >= 0.5)::int AS frustrated,
           COALESCE(AVG(sr.p_abandon) FILTER (WHERE sr.p_abandon IS NOT NULL), 0)::float AS avg_p_abandon,
           count(*) FILTER (WHERE s.is_demo)::int AS demo_sessions
         FROM sessions s
         LEFT JOIN scoring_results sr ON sr.session_id = s.id
         WHERE ${w}`,
        params,
      );

      const dynamics = await pool.query(
        `SELECT date_trunc('day', s.started_at)::date AS day,
                count(*)::int AS sessions,
                COALESCE(AVG(sr.friction_score), 0)::float AS avg_friction
         FROM sessions s
         LEFT JOIN scoring_results sr ON sr.session_id = s.id
         WHERE ${w}
         GROUP BY 1
         ORDER BY 1`,
        params,
      );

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

      const k = kpi.rows[0];
      return res.json({
        kpi: {
          sessions: k.sessions,
          avg_friction: k.avg_friction,
          avg_friction_100: Math.round(k.avg_friction * 100),
          frustrated: k.frustrated,
          avg_p_abandon: k.avg_p_abandon,
          demo_sessions: k.demo_sessions,
        },
        dynamics: dynamics.rows,
        distribution: distribution.rows[0],
        note: k.demo_sessions > 0 ? 'В выборке есть демонстрационные данные' : null,
      });
    },
  };
}
