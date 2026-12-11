import { planFollowUp } from '../domain/followup.js';

/** Журнал аномалий и автоматические следующие шаги. Ошибка здесь не отменяет уже сохранённую оценку. */
export async function recordFollowUp(pool, { sessionId, status, pAbandon, anomaly }) {
  const steps = planFollowUp({ status, pAbandon, anomaly });
  if (anomaly?.anomalous) {
    await pool.query(
      `INSERT INTO anomaly_events (session_id, score, reasons, action)
       VALUES ($1, $2, $3::jsonb, $4)`,
      [sessionId, anomaly.score, JSON.stringify(anomaly.reasons), anomaly.action],
    );
  }
  for (const step of steps) {
    await pool.query(
      `INSERT INTO scoring_alerts (session_id, kind, message)
       VALUES ($1, $2, $3)
       ON CONFLICT (session_id, kind) DO UPDATE
         SET message = EXCLUDED.message, created_at = NOW()`,
      [sessionId, step.kind, step.message],
    );
  }
  return steps;
}
