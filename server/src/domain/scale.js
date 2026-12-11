/** Сколько параллельных заданий скоринга держать при текущей глубине очереди. */
export function desiredConcurrency(pending, { min = 1, max = 4, perJob = 4 } = {}) {
  const n = Math.max(0, Number(pending) || 0);
  const cap = Math.max(min, max);
  if (n === 0) return min;
  return Math.max(min, Math.min(cap, Math.ceil(n / perJob)));
}
