import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateFeatures, frictionScore, sessionStatus, backoffMs } from '../../src/server/features.js';
import { validateBatch, checkBodySize } from '../../src/server/schema.js';
import { normalize, intensity } from '../../src/server/heatmap.js';
import { createBreaker } from '../../src/server/breaker.js';

const page = { url: '/checkout', viewportW: 1440, viewportH: 800, docW: 1440, docH: 2000 };
const ev = (type, t, o = {}) => ({ type, t, x: 0, y: 0, ...o });

test('UT-15 подсчёт кликов, повторных и мёртвых кликов', () => {
  const f = aggregateFeatures([ev('click', 0), ev('click', 100), ev('rage_click', 150), ev('dead_click', 200)], page, 10000);
  assert.deepEqual([f.clicks, f.rage_clicks, f.dead_clicks], [2, 1, 1]);
});
test('UT-16 бездействием считаются интервалы без событий дольше 5 с', () => {
  const f = aggregateFeatures([ev('click', 0), ev('click', 2000), ev('click', 9000)], page, 10000);
  assert.equal(f.idle_ms, 7000); assert.equal(f.idle_ratio, 0.7);
});
test('UT-17 глубина прокрутки — максимум по событиям, не более 1', () => {
  const f = aggregateFeatures([ev('scroll', 0, { y: 400 }), ev('scroll', 10, { y: 1500 })], page, 5000);
  assert.equal(f.scroll_depth, 1);
});
test('UT-18 Friction Score: C_rage = 2, C_dead = 1, idle = 0,25 даёт 0,60', () => {
  assert.ok(Math.abs(frictionScore({ rage_clicks: 2, dead_clicks: 1, idle_ratio: 0.25 }) - 0.6) < 1e-9);
});
test('UT-19 Friction Score ограничен сверху значением 1', () => {
  assert.equal(frictionScore({ rage_clicks: 10, dead_clicks: 5, idle_ratio: 0.9 }), 1);
});
test('UT-20 Friction Score без аномалий равен 0', () => {
  assert.equal(frictionScore({ rage_clicks: 0, dead_clicks: 0, idle_ratio: 0 }), 0);
});
test('UT-21 статус «критическая» при P_abandon > 0,75', () => {
  assert.equal(sessionStatus({ fs: 0.4, pAbandon: 0.8 }), 'critical');
});
test('UT-22 статус «критическая» при FS >= 0,70 без ответа ML', () => {
  assert.equal(sessionStatus({ fs: 0.7, pAbandon: null }), 'critical');
});
test('UT-23 пороги статусов: норма и проблемная сессия', () => {
  assert.equal(sessionStatus({ fs: 0.2, pAbandon: 0.3 }), 'normal');
  assert.equal(sessionStatus({ fs: 0.55, pAbandon: 0.5 }), 'problem');
});
const good = () => ({ sessionId: '3f2c9a52-7d1e-4c8b-9a41-0b6f6d2e7a10', seq: 0, page, events: [ev('click', 5)] });
test('UT-24 корректный пакет проходит проверку схемы', () => {
  assert.equal(validateBatch(good()).ok, true);
});
test('UT-25 пакет без sessionId и с отрицательным seq отклоняется', () => {
  const b = good(); delete b.sessionId; b.seq = -1;
  const r = validateBatch(b); assert.equal(r.ok, false); assert.ok(r.errors.includes('sessionId') && r.errors.includes('seq'));
});
test('UT-26 событие input со значением, отличным от «***», отклоняется', () => {
  const b = good(); b.events.push(ev('input', 9, { value: '4111' }));
  assert.equal(validateBatch(b).ok, false);
});
test('UT-27 тело запроса больше 256 Кбайт отклоняется', () => {
  assert.equal(checkBodySize('x'.repeat(256 * 1024 + 1)), false); assert.equal(checkBodySize('x'.repeat(1000)), true);
});
test('UT-28 нормализация координат относительно размеров документа', () => {
  assert.deepEqual(normalize({ x: 720, y: 500 }, { docW: 1440, docH: 2000 }), { xn: 0.5, yn: 0.25 });
});
test('UT-29 максимум интенсивности находится в точке с наибольшим числом кликов', () => {
  const pts = [...Array(10).fill({ x: 100, y: 100 }), { x: 400, y: 300 }];
  assert.ok(intensity(pts, 100, 100) > intensity(pts, 400, 300));
  assert.ok(intensity(pts, 100, 100) > intensity(pts, 160, 100));
});
test('UT-30 Circuit Breaker размыкается после 5 ошибок и пробует снова через 30 с', () => {
  let t = 0; const br = createBreaker({ now: () => t });
  for (let i = 0; i < 4; i++) br.failure(); assert.equal(br.state, 'closed');
  br.failure(); assert.equal(br.state, 'open'); assert.equal(br.allow(), false);
  t = 30000; assert.equal(br.state, 'half-open'); assert.equal(br.allow(), true);
  br.success(); assert.equal(br.state, 'closed');
});
test('UT-31 пауза повторов растёт экспоненциально и ограничена', () => {
  assert.deepEqual([1, 2, 3, 4].map(backoffMs), [1000, 2000, 4000, 8000]); assert.equal(backoffMs(20), 60000);
});
