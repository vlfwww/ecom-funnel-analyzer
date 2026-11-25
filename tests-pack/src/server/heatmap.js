// Нормализация координат и гауссова интенсивность тепловой карты.
export const normalize = ({ x, y }, { docW, docH }) => ({ xn: x / docW, yn: y / docH });
export function intensity(points, x, y, sigma = 25) {
  return points.reduce((s, p) => s + Math.exp(-((x - p.x) ** 2 + (y - p.y) ** 2) / (2 * sigma ** 2)), 0);
}
