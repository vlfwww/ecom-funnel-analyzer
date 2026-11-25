import { FEATURES } from '../src/vector.js';

/** Синтетический генератор сессий по правилам поведения (не реальные данные). */
export function generateSynthetic(n = 2000, seed = 42) {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const X = [];
  const y = [];
  for (let i = 0; i < n; i++) {
    const funnel_step = 1 + Math.floor(rnd() * 4);
    const rage_clicks = Math.floor(rnd() * (funnel_step >= 3 ? 8 : 3));
    const dead_clicks = Math.floor(rnd() * (funnel_step >= 3 ? 5 : 2));
    const idle_ratio = Math.min(1, rnd() * (funnel_step >= 3 ? 0.9 : 0.4));
    const clicks_per_min = 5 + rnd() * 40 + rage_clicks * 2;
    const scroll_depth = Math.min(1, rnd());
    const mouse_path_per_s = 50 + rnd() * 500;
    const field_revisits = Math.floor(rnd() * (funnel_step >= 3 ? 6 : 2));
    const row = {
      clicks_per_min,
      rage_clicks,
      dead_clicks,
      idle_ratio,
      scroll_depth,
      mouse_path_per_s,
      field_revisits,
      funnel_step,
    };
    // Правило: больше повторных кликов и бездействия на шагах оплаты → выше отказ
    const logit =
      -0.6 +
      0.45 * rage_clicks +
      0.35 * dead_clicks +
      2.2 * idle_ratio +
      0.4 * field_revisits +
      0.55 * (funnel_step - 1) -
      0.35 * scroll_depth +
      (rnd() - 0.5) * 0.4;
    const p = 1 / (1 + Math.exp(-logit));
    X.push(row);
    y.push(rnd() < p ? 1 : 0);
  }
  return { X, y, FEATURES };
}

export function stratifiedSplit(X, y, ratios = [0.7, 0.15, 0.15], seed = 7) {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const idx = X.map((_, i) => i).sort(() => rnd() - 0.5);
  const byClass = { 0: [], 1: [] };
  for (const i of idx) byClass[y[i]].push(i);
  const take = (arr, r0, r1) => {
    const a = Math.floor(arr.length * r0);
    const b = Math.floor(arr.length * r1);
    return arr.slice(a, b);
  };
  const pick = (r0, r1) => [...take(byClass[0], r0, r1), ...take(byClass[1], r0, r1)];
  const trainIdx = pick(0, ratios[0]);
  const valIdx = pick(ratios[0], ratios[0] + ratios[1]);
  const testIdx = pick(ratios[0] + ratios[1], 1);
  const slice = (ids) => ({
    X: ids.map((i) => X[i]),
    y: ids.map((i) => y[i]),
  });
  return { train: slice(trainIdx), val: slice(valIdx), test: slice(testIdx) };
}
