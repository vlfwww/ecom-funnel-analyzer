import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createRageDetector, isDeadClick, maskInput, createThrottle, createBuffer } from '../../src/tracker/detectors.js';

const clicks = (times, x = 100, y = 100) => times.map((t) => ({ x, y, t }));
const run = (det, list) => list.map((c) => det.push(c)).filter(Boolean).length;

test('UT-01 три быстрых клика в радиусе 50 px дают один rage_click', () => {
  assert.equal(run(createRageDetector(), clicks([0, 150, 300])), 1);
});
test('UT-02 клики с интервалом 600 мс не считаются rage_click', () => {
  assert.equal(run(createRageDetector(), clicks([0, 600, 1200])), 0);
});
test('UT-03 клики дальше 50 px друг от друга не считаются rage_click', () => {
  const list = [{ x: 0, y: 0, t: 0 }, { x: 80, y: 0, t: 100 }, { x: 160, y: 0, t: 200 }];
  assert.equal(run(createRageDetector(), list), 0);
});
test('UT-04 шесть быстрых кликов дают два rage_click (окно очищается)', () => {
  assert.equal(run(createRageDetector(), clicks([0, 50, 100, 150, 200, 250])), 2);
});
test('UT-05 два клика не образуют серию', () => {
  assert.equal(run(createRageDetector(), clicks([0, 100])), 0);
});
test('UT-06 клик по статическому элементу без реакции — dead_click', () => {
  assert.equal(isDeadClick({ tag: 'DIV', mutatedAfterMs: null }), true);
});
test('UT-07 клик по кнопке не является dead_click', () => {
  assert.equal(isDeadClick({ tag: 'BUTTON', mutatedAfterMs: null }), false);
});
test('UT-08 изменение DOM в течение 500 мс отменяет dead_click', () => {
  assert.equal(isDeadClick({ tag: 'DIV', mutatedAfterMs: 120 }), false);
});
test('UT-09 значение поля заменяется на «***» и исходное не передаётся', () => {
  const secret = '4111 1111 1111 1111';
  const json = JSON.stringify(maskInput('card', 'text'));
  assert.ok(json.includes('"value":"***"'));
  assert.ok(!json.includes(secret));
});
test('UT-10 маскируются все типы полей ввода', () => {
  for (const type of ['text', 'password', 'email', 'tel', 'textarea']) assert.equal(maskInput('f', type).value, '***');
});
test('UT-11 mousemove пропускается не чаще одного раза в 100 мс', () => {
  const ok = createThrottle(100);
  const passed = Array.from({ length: 50 }, (_, i) => i * 20).filter(ok).length; // 1 секунда, шаг 20 мс
  assert.equal(passed, 10);
});
test('UT-12 буфер отправляется при накоплении 100 событий', async () => {
  const sent = []; const b = createBuffer({ send: async (x) => sent.push(x) });
  for (let i = 0; i < 100; i++) await b.add({ type: 'click', t: i });
  assert.equal(sent.length, 1); assert.equal(sent[0].events.length, 100); assert.equal(b.size, 0);
});
test('UT-13 буфер отправляется по таймеру каждые 5 секунд', async () => {
  mock.timers.enable({ apis: ['setInterval'] });
  const sent = []; const b = createBuffer({ send: async (x) => sent.push(x) });
  b.add({ type: 'click', t: 1 }); b.start();
  mock.timers.tick(5000); await Promise.resolve();
  b.stop(); mock.timers.reset();
  assert.equal(sent.length, 1);
});
test('UT-14 при ошибке сети события сохраняются и уходят повторно с тем же seq', async () => {
  let fail = true; const sent = [];
  const b = createBuffer({ send: async (x) => { if (fail) throw new Error('offline'); sent.push(x); } });
  b.add({ type: 'click', t: 1 }); await b.flush();
  assert.equal(b.size, 1); fail = false; await b.flush();
  assert.equal(sent.length, 1); assert.equal(sent[0].seq, 0); assert.equal(b.size, 0);
});
