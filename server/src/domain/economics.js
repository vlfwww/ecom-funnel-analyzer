/**
 * Оценка эффекта от снятия UX-барьеров.
 * Допущение: пятая часть критических сессий конвертируется не хуже текущей воронки.
 */
export function economicEffect({ sessions, orders, revenue, critical, saveRate = 0.2 }) {
  const n = Math.max(0, Number(sessions) || 0);
  const o = Math.max(0, Number(orders) || 0);
  const rev = Math.max(0, Number(revenue) || 0);
  const crit = Math.max(0, Number(critical) || 0);
  const conversion = n > 0 ? o / n : 0;
  const aov = o > 0 ? rev / o : 0;
  const rate = conversion > 0 ? conversion : 0.05;
  const recoverable = crit * saveRate;
  const extraOrders = recoverable * rate;
  const extraRevenue = extraOrders * aov;
  return {
    sessions: n,
    orders: o,
    revenue: round2(rev),
    critical: crit,
    conversion: round4(conversion),
    average_order: round2(aov),
    save_rate: saveRate,
    recoverable_sessions: round2(recoverable),
    extra_orders: round2(extraOrders),
    extra_revenue: round2(extraRevenue),
    assumption: '20% критических сессий возвращаются к покупке после устранения барьера, с текущей конверсией и средним чеком.',
  };
}

const round2 = (v) => Math.round(v * 100) / 100;
const round4 = (v) => Math.round(v * 10000) / 10000;
