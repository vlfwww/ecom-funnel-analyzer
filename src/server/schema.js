// Проверка пакета телеметрии (в проекте реализуется схемой zod с тем же поведением).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TYPES = new Set(['click', 'mousemove', 'scroll', 'rage_click', 'dead_click', 'input', 'pageview', 'error']);
export const MAX_BODY_BYTES = 256 * 1024;
export function validateBatch(b) {
  const errors = [];
  if (!b || typeof b !== 'object') return { ok: false, errors: ['body'] };
  if (!UUID.test(b.sessionId ?? '')) errors.push('sessionId');
  if (!Number.isInteger(b.seq) || b.seq < 0) errors.push('seq');
  const p = b.page ?? {};
  for (const k of ['viewportW', 'viewportH', 'docW', 'docH']) if (!(p[k] > 0)) errors.push('page.' + k);
  if (!Array.isArray(b.events)) errors.push('events');
  else b.events.forEach((e, i) => {
    if (!TYPES.has(e.type)) errors.push(`events[${i}].type`);
    if (!(e.t >= 0)) errors.push(`events[${i}].t`);
    if (e.type === 'input' && e.value !== '***') errors.push(`events[${i}].value`);
  });
  return { ok: errors.length === 0, errors };
}
export const checkBodySize = (json) => Buffer.byteLength(json, 'utf8') <= MAX_BODY_BYTES;
