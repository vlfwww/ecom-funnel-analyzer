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
