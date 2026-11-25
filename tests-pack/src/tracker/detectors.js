// Детекторы аномалий поведения в браузере (трекер).
// Rage Click: >= minClicks кликов в окне windowMs, все в радиусе radius от первого клика окна.
export function createRageDetector({ windowMs = 400, radius = 50, minClicks = 3 } = {}) {
  let win = [];
  return {
    /** @returns {boolean} true, если зафиксирован rage_click */
    push({ x, y, t }) {
      win.push({ x, y, t });
      win = win.filter((c) => t - c.t <= windowMs);
      if (win.length < minClicks) return false;
      const first = win[0];
      const ok = win.every((c) => Math.hypot(c.x - first.x, c.y - first.y) <= radius);
      if (ok) { win = []; return true; }
      return false;
    },
  };
}

const INTERACTIVE_TAGS = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);
// Dead Click: клик по неинтерактивному элементу без изменений DOM в течение 500 мс.
export function isDeadClick({ tag, role = null, hasOnclick = false, mutatedAfterMs = null }, waitMs = 500) {
  const interactive = INTERACTIVE_TAGS.has(tag) || role === 'button' || hasOnclick;
  if (interactive) return false;
  return mutatedAfterMs === null || mutatedAfterMs > waitMs;
}

// Принудительное маскирование: значение поля никогда не читается и не передаётся.
export function maskInput(fieldId, type = 'text') {
  return { type: 'input', field: fieldId, inputType: type, value: '***' };
}

// Ограничение частоты: событие пропускается, если с прошлого прошло меньше intervalMs.
export function createThrottle(intervalMs) {
  let last = -Infinity;
  return (t) => { if (t - last >= intervalMs) { last = t; return true; } return false; };
}

// Буфер событий: отправка по размеру (maxEvents) или по таймеру (flushMs).
// При ошибке отправки события остаются в буфере, повторная отправка идёт с тем же seq.
export function createBuffer({ send, maxEvents = 100, flushMs = 5000 }) {
  let events = []; let seq = 0; let pendingSeq = null; let timer = null;
  async function flush() {
    if (events.length === 0) return;
    const batchSeq = pendingSeq ?? seq;
    pendingSeq = batchSeq;
    const batch = { seq: batchSeq, events: events.slice() };
    try {
      await send(batch);
      events = events.slice(batch.events.length); pendingSeq = null; seq = batchSeq + 1;
    } catch { /* события остаются в буфере */ }
  }
  return {
    add(e) { events.push(e); if (events.length >= maxEvents) return flush(); },
    start() { timer = setInterval(flush, flushMs); },
    stop() { clearInterval(timer); },
    flush,
    get size() { return events.length; },
  };
}
