const pool = require("../config/db");
const { calculateFrictionScore } = require("../../ai-service/src/friction");

const aiServiceUrl = process.env.AI_SERVICE_URL ?? "http://127.0.0.1:5001";

const localSessionScore = (session) => ({
  ...session,
  friction_score: calculateFrictionScore({
    inactivity_ms: Number(session.inactivity_ms ?? 0),
    scroll_count: Number(session.scroll_count ?? 0),
    rage_click_count: Number(session.rage_click_count ?? 0),
  }),
  p_abandon: 0,
});

const getSessions = async (req, res) => {
  try {
    const result = await pool.query(
      `WITH recent_sessions AS (
         SELECT session_uuid, created_at, last_seen_at
         FROM sessions
         ORDER BY last_seen_at DESC
         LIMIT 200
       ),
       events AS (
         SELECT telemetry.session_uuid,
                event->>'type' AS event_type,
                (event->>'timestamp')::bigint AS event_timestamp
         FROM telemetry
         JOIN recent_sessions USING (session_uuid)
         CROSS JOIN LATERAL jsonb_array_elements(telemetry.events) AS entry(event)
       ),
       ordered_events AS (
         SELECT session_uuid, event_type, event_timestamp,
                LAG(event_timestamp) OVER (
                  PARTITION BY session_uuid ORDER BY event_timestamp
                ) AS previous_timestamp
         FROM events
       ),
       aggregates AS (
         SELECT session_uuid,
                COUNT(*) FILTER (WHERE event_type = 'scroll')::integer AS scroll_count,
                COUNT(*) FILTER (WHERE event_type = 'rage_click')::integer AS rage_click_count,
                COALESCE(
                  SUM(LEAST(GREATEST(event_timestamp - previous_timestamp - 5000, 0), 30000))
                    FILTER (WHERE previous_timestamp IS NOT NULL),
                  0
                )::bigint AS inactivity_ms,
                COUNT(*)::integer AS event_count
         FROM ordered_events
         GROUP BY session_uuid
       )
       SELECT recent_sessions.session_uuid,
              recent_sessions.created_at,
              recent_sessions.last_seen_at,
              COALESCE(aggregates.scroll_count, 0) AS scroll_count,
              COALESCE(aggregates.rage_click_count, 0) AS rage_click_count,
              COALESCE(aggregates.inactivity_ms, 0) AS inactivity_ms,
              COALESCE(aggregates.event_count, 0) AS event_count
       FROM recent_sessions
       LEFT JOIN aggregates USING (session_uuid)
       ORDER BY recent_sessions.last_seen_at DESC
       `,
    );

    if (result.rows.length === 0) {
      return res.json([]);
    }

    const baseSessions = result.rows.map((session) => localSessionScore(session));

    try {
      const response = await fetch(`${aiServiceUrl}/score`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessions: result.rows.map((session) => ({
            session_uuid: session.session_uuid,
            inactivity_ms: Number(session.inactivity_ms),
            scroll_count: Number(session.scroll_count),
            rage_click_count: Number(session.rage_click_count),
          })),
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        throw new Error(`AI scoring service returned ${response.status}`);
      }
      const scored = await response.json();
      const scores = new Map(
        (scored.sessions ?? []).map((session) => [session.session_uuid, session]),
      );
      return res.json(
        baseSessions.map((session) => ({
          ...session,
          ...(scores.get(session.session_uuid) ?? {}),
        })),
      );
    } catch (error) {
      console.warn("AI scoring fallback activated:", error.message || error);
      return res.json(baseSessions);
    }
  } catch (error) {
    console.error("Session analytics request failed:", error);
    return res.status(500).json({
      success: false,
      message: "Не удалось получить оценку сессий.",
    });
  }
};

const getSessionEvents = async (req, res) => {
  const sessionUuid = req.params.sessionUuid;
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(sessionUuid)) {
    return res.status(400).json({
      success: false,
      message: "Некорректный идентификатор сессии",
    });
  }

  try {
    const result = await pool.query(
      `SELECT event
       FROM telemetry
      CROSS JOIN LATERAL jsonb_array_elements(telemetry.events) AS entry(event)
       WHERE session_uuid = $1
       ORDER BY (event->>'timestamp')::bigint
       LIMIT 20000`,
      [sessionUuid],
    );
    return res.json(result.rows.map((row) => row.event));
  } catch (error) {
    console.error("Session event request failed:", error);
    return res.status(500).json({
      success: false,
      message: "Не удалось загрузить события сессии",
    });
  }
};

module.exports = { getSessions, getSessionEvents };
