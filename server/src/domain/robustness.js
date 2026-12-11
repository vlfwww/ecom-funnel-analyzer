/** Допустимые диапазоны вектора модели. Выход за них — искажение, не отказ сервиса. */
export const FEATURE_LIMITS = {
  clicks_per_min: [0, 400],
  rage_clicks: [0, 40],
  dead_clicks: [0, 40],
  idle_ratio: [0, 1],
  scroll_depth: [0, 1],
  mouse_path_per_s: [0, 5000],
  field_revisits: [0, 30],
  funnel_step: [1, 4],
};

const INTEGER_FEATURES = new Set(['rage_clicks', 'dead_clicks', 'field_revisits', 'funnel_step']);

/**
 * Обрезает искажённые координаты вектора. Нечисловые поля не восстанавливаются.
 * @param {Record<string, number>} raw
 */
export function sanitizeVector(raw) {
  const features = {};
  const clipped = [];
  for (const [key, [lo, hi]] of Object.entries(FEATURE_LIMITS)) {
    const n = Number(raw?.[key]);
    if (!Number.isFinite(n)) return { ok: false, errors: [key], features: null, clipped };
    let v = Math.min(hi, Math.max(lo, n));
    if (INTEGER_FEATURES.has(key)) v = Math.round(v);
    if (v !== n) clipped.push(key);
    features[key] = v;
  }
  return { ok: true, features, clipped };
}

/**
 * Детектор аномалий по уже агрегированным признакам.
 * Сервис не отбрасывает сессию: вектор обрезается, событие пишется в журнал.
 */
export function detectAnomaly(features) {
  const reasons = [];
  if (features.rage_clicks >= 12) reasons.push('серия повторных кликов');
  if (features.dead_clicks >= 15) reasons.push('серия кликов без отклика');
  if (features.idle_ratio >= 0.92 && features.clicks_per_min >= 80) reasons.push('противоречивая активность');
  if (features.mouse_path_per_s >= 4000) reasons.push('неправдоподобная скорость курсора');
  if (features.clicks_per_min >= 300) reasons.push('частота кликов вне рабочего диапазона');
  return {
    anomalous: reasons.length > 0,
    score: Math.min(1, reasons.length / 3),
    reasons,
    action: reasons.length ? 'clip_and_score' : 'score',
  };
}
