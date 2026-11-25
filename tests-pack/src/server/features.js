// Агрегация признаков сессии и расчёт индекса фрустрации (Friction Score).
export const IDLE_GAP_MS = 5000;
export const WEIGHTS = { w1: 0.2, w2: 0.1, w3: 0.4 };
const INTERACTION = new Set(['click', 'mousemove', 'scroll', 'input']);

export function aggregateFeatures(events, page, durationMs) {
  const f = { clicks: 0, rage_clicks: 0, dead_clicks: 0, idle_ms: 0, scroll_depth: 0, mouse_path_px: 0 };
  let prev = null; let lastMove = null;
  for (const e of [...events].sort((a, b) => a.t - b.t)) {
    if (e.type === 'click') f.clicks++;
    if (e.type === 'rage_click') f.rage_clicks++;
    if (e.type === 'dead_click') f.dead_clicks++;
    if (e.type === 'scroll') f.scroll_depth = Math.max(f.scroll_depth, Math.min(1, (e.y + page.viewportH) / page.docH));
    if (e.type === 'mousemove') {
      if (lastMove) f.mouse_path_px += Math.hypot(e.x - lastMove.x, e.y - lastMove.y);
      lastMove = e;
    }
    if (INTERACTION.has(e.type)) {
      if (prev !== null && e.t - prev > IDLE_GAP_MS) f.idle_ms += e.t - prev;
      prev = e.t;
    }
  }
  f.idle_ratio = durationMs > 0 ? Math.min(1, f.idle_ms / durationMs) : 0;
  return f;
}

// FS = min{1; w1*C_rage + w2*C_dead + w3*T_idle/T_total}
export function frictionScore({ rage_clicks, dead_clicks, idle_ratio }, w = WEIGHTS) {
  return Math.min(1, w.w1 * rage_clicks + w.w2 * dead_clicks + w.w3 * idle_ratio);
}

// Статус сессии: критическая при P_abandon > 0,75 или FS >= 0,70; проблемная при FS >= 0,50.
export function sessionStatus({ fs, pAbandon = null }) {
  if ((pAbandon !== null && pAbandon > 0.75) || fs >= 0.7) return 'critical';
  if (fs >= 0.5) return 'problem';
  return 'normal';
}

export const backoffMs = (attempt) => Math.min(60000, 1000 * 2 ** (attempt - 1));
