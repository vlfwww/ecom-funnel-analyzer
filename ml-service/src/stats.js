import { rocAuc } from './metrics.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function kFoldIndices(n, k = 5, seed = 7) {
  const idx = Array.from({ length: n }, (_, i) => i);
  const rnd = mulberry32(seed);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  const folds = Array.from({ length: k }, () => []);
  idx.forEach((id, i) => folds[i % k].push(id));
  return folds;
}

function logisticFit(rows, y, epochs = 40, lr = 0.08) {
  const keys = Object.keys(rows[0] || {});
  let w = Array(keys.length).fill(0);
  let b = 0;
  for (let e = 0; e < epochs; e += 1) {
    let gb = 0;
    const gw = Array(keys.length).fill(0);
    for (let i = 0; i < rows.length; i += 1) {
      const z = keys.reduce((s, k, j) => s + w[j] * Number(rows[i][k] || 0), b);
      const p = 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));
      const err = p - y[i];
      gb += err;
      keys.forEach((k, j) => {
        gw[j] += err * Number(rows[i][k] || 0);
      });
    }
    b -= (lr * gb) / rows.length;
    w = w.map((wj, j) => wj - (lr * gw[j]) / rows.length);
  }
  return (row) => {
    const z = keys.reduce((s, k, j) => s + w[j] * Number(row[k] || 0), b);
    return 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));
  };
}

/** Кросс-валидация логистического бейзлайна. Возвращает AUC по фолдам. */
export function kFoldLogisticAuc(rows, labels, k = 5) {
  const n = Math.min(rows.length, labels.length);
  const folds = kFoldIndices(n, k);
  const scores = [];
  for (let i = 0; i < k; i += 1) {
    const testIdx = new Set(folds[i]);
    const trainX = [];
    const trainY = [];
    const testX = [];
    const testY = [];
    for (let r = 0; r < n; r += 1) {
      if (testIdx.has(r)) {
        testX.push(rows[r]);
        testY.push(labels[r]);
      } else {
        trainX.push(rows[r]);
        trainY.push(labels[r]);
      }
    }
    if (!trainX.length || !testX.length) continue;
    if (new Set(testY).size < 2) continue;
    const predict = logisticFit(trainX, trainY);
    scores.push(rocAuc(testY, testX.map(predict)));
  }
  const finite = scores.filter((v) => Number.isFinite(v));
  const mean = finite.length ? finite.reduce((s, v) => s + v, 0) / finite.length : null;
  return { k, folds: finite.map((v) => Number(v.toFixed(4))), mean_auc: mean == null ? null : Number(mean.toFixed(4)) };
}

/** Дополнение функции ошибок: в установленном Node нет Math.erfc. */
function erfc(x) {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const tau = t * Math.exp(
    -z * z
    - 1.26551223
    + t * (1.00002368
      + t * (0.37409196
        + t * (0.09678418
          + t * (-0.18628806
            + t * (0.27886807
              + t * (-1.13520398
                + t * (1.48851587
                  + t * (-0.82215223 + t * 0.17087277)))))))),
  );
  return x >= 0 ? tau : 2 - tau;
}

/** Двухвыборочный z-тест долей (recall модели против бейзлайна). */
export function twoProportionZ(successA, nA, successB, nB) {
  if (nA <= 0 || nB <= 0) return { z: 0, p_value: 1, reject_h0: false };
  const p1 = successA / nA;
  const p2 = successB / nB;
  const p = (successA + successB) / (nA + nB);
  const se = Math.sqrt(Math.max(p * (1 - p) * (1 / nA + 1 / nB), 0));
  const z = se > 0 ? (p1 - p2) / se : 0;
  const pValue = erfc(Math.abs(z) / Math.SQRT2);
  return { z: Number(z.toFixed(3)), p_value: Number(pValue.toFixed(4)), reject_h0: pValue < 0.05 };
}

export function confusion(y, p, thr = 0.5) {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  y.forEach((yy, i) => {
    const pred = p[i] >= thr ? 1 : 0;
    if (pred && yy) tp += 1;
    else if (pred && !yy) fp += 1;
    else if (!pred && !yy) tn += 1;
    else fn += 1;
  });
  return { tp, fp, tn, fn, threshold: thr };
}

export function withNoise(rows, seed = 3, scale = 0.15) {
  const rnd = mulberry32(seed);
  return rows.map((row) => {
    const next = { ...row };
    for (const key of Object.keys(next)) {
      if (key === 'funnel_step') continue;
      const base = Number(next[key]) || 0;
      const span = Math.max(Math.abs(base), 1);
      next[key] = base + (rnd() - 0.5) * 2 * scale * span;
    }
    return next;
  });
}
