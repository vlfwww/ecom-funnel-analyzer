// Метрики качества классификатора (используются скриптом evaluate и тестами).
export function rocAuc(y, p) {
  const pos = []; const neg = [];
  y.forEach((yy, i) => (yy === 1 ? pos : neg).push(p[i]));
  if (!pos.length || !neg.length) return NaN;
  let s = 0;
  for (const a of pos) for (const b of neg) s += a > b ? 1 : a === b ? 0.5 : 0;
  return s / (pos.length * neg.length);
}
export const brier = (y, p) => y.reduce((s, yy, i) => s + (p[i] - yy) ** 2, 0) / y.length;
export function precisionRecall(y, p, thr = 0.5) {
  let tp = 0, fp = 0, fn = 0;
  y.forEach((yy, i) => { const pred = p[i] >= thr ? 1 : 0; if (pred && yy) tp++; else if (pred && !yy) fp++; else if (!pred && yy) fn++; });
  const precision = tp + fp ? tp / (tp + fp) : 0; const recall = tp + fn ? tp / (tp + fn) : 0;
  return { precision, recall, f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0 };
}
// Индекс стабильности распределения (PSI) для мониторинга дрейфа.
export function psi(expected, actual, bins = 10) {
  const lo = Math.min(...expected, ...actual), hi = Math.max(...expected, ...actual), w = (hi - lo) / bins || 1;
  const hist = (a) => { const h = Array(bins).fill(0); a.forEach((v) => h[Math.min(bins - 1, Math.floor((v - lo) / w))]++); return h.map((c) => Math.max(c / a.length, 1e-6)); };
  const e = hist(expected), a = hist(actual);
  return e.reduce((s, ei, i) => s + (a[i] - ei) * Math.log(a[i] / ei), 0);
}
