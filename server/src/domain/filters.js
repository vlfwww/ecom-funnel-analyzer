/** Общие условия кросс-фильтра аналитики. Пустые значения не сужают выборку. */
export function appendAnalyticsFilters(where, params, { status, device } = {}) {
  if (device) {
    params.push(device);
    where.push(`s.device_type = $${params.length}`);
  }
  if (status === 'fallback') where.push(`sr.status = 'fallback'`);
  else if (status === 'critical') {
    where.push(`(sr.status = 'critical' OR (COALESCE(sr.status, '') <> 'fallback' AND COALESCE(sr.friction_score, 0) >= 0.7))`);
  } else if (status === 'problem') {
    where.push(`COALESCE(sr.friction_score, 0) >= 0.5 AND COALESCE(sr.friction_score, 0) < 0.7 AND COALESCE(sr.status, '') NOT IN ('fallback', 'critical')`);
  } else if (status === 'normal') {
    where.push(`COALESCE(sr.friction_score, 0) < 0.5 AND COALESCE(sr.status, '') NOT IN ('fallback', 'critical')`);
  }
}
