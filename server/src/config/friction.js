/** Веса формулы Friction Score (FS = min{1; ω1·C_rage + ω2·C_dead + ω3·T_idle/T_total}) */
export function getFrictionWeights() {
  return {
    w1: Number(process.env.FRICTION_W1 ?? 0.2),
    w2: Number(process.env.FRICTION_W2 ?? 0.1),
    w3: Number(process.env.FRICTION_W3 ?? 0.4),
  };
}
