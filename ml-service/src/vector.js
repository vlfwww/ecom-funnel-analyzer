// Подготовка вектора признаков для модели.
export const FEATURES = ['clicks_per_min', 'rage_clicks', 'dead_clicks', 'idle_ratio', 'scroll_depth', 'mouse_path_per_s', 'field_revisits', 'funnel_step'];
export const standardize = (x, mean, std) => (x - mean) / std;
export function validateVector(v) {
  const errors = [];
  for (const k of FEATURES) if (!Number.isFinite(v?.[k])) errors.push(k);
  if (errors.length === 0) {
    for (const k of ['idle_ratio', 'scroll_depth']) if (v[k] < 0 || v[k] > 1) errors.push(k);
    if (!Number.isInteger(v.funnel_step) || v.funnel_step < 1 || v.funnel_step > 4) errors.push('funnel_step');
  }
  return { ok: errors.length === 0, errors };
}
export function pickVersion(registry, requested = 'active') {
  const v = requested === 'active' ? registry.active : requested;
  return registry.versions.includes(v) ? v : null;
}

const LIMITS = {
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

/** Обрезает искажённые, но числовые координаты. Нечисловые по-прежнему отклоняются. */
export function sanitizeVector(raw) {
  const features = {};
  const clipped = [];
  for (const key of FEATURES) {
    const n = Number(raw?.[key]);
    if (!Number.isFinite(n)) return { ok: false, errors: [key], features: null, clipped };
    const [lo, hi] = LIMITS[key];
    let v = Math.min(hi, Math.max(lo, n));
    if (INTEGER_FEATURES.has(key)) v = Math.round(v);
    if (v !== n) clipped.push(key);
    features[key] = v;
  }
  return { ok: true, features, clipped };
}
