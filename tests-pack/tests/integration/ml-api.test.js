import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMlService } from '../helpers/ml.js'; // запускает ml-service на свободном порту с тестовой моделью

let ml; const KEY = 'test-service-key';
before(async () => { ml = await startMlService({ serviceKey: KEY }); });
after(async () => { await ml.close(); });

const vec = { clicks_per_min: 14, rage_clicks: 2, dead_clicks: 1, idle_ratio: 0.25, scroll_depth: 0.6, mouse_path_per_s: 310, field_revisits: 3, funnel_step: 3 };
const predict = (features, key = KEY) => fetch(ml.url + '/v1/predict', {
  method: 'POST', headers: { 'content-type': 'application/json', ...(key && { 'x-service-key': key }) },
  body: JSON.stringify({ model_version: 'active', features }) });

test('IT-26 /v1/predict: код 200, p_abandon в [0; 1], версия и важность признаков', async () => {
  const res = await predict(vec); assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.p_abandon >= 0 && body.p_abandon <= 1);
  assert.ok(body.model_version); assert.equal(Object.keys(body.importances).length, 8);
});
test('IT-27 неполный вектор признаков: код 400', async () => {
  const { rage_clicks, ...incomplete } = vec; assert.equal((await predict(incomplete)).status, 400);
});
test('IT-28 запрос без ключа сервиса: код 401', async () => {
  assert.equal((await predict(vec, null)).status, 401);
});
test('IT-29 /health возвращает состояние и активную версию модели', async () => {
  const body = await (await fetch(ml.url + '/health')).json(); assert.equal(body.status, 'ok'); assert.ok(body.model_version);
});
test('IT-30 переключение активной версии меняет model_version в ответе', async () => {
  const before = (await (await predict(vec)).json()).model_version;
  await ml.activate('previous'); const after = (await (await predict(vec)).json()).model_version;
  assert.notEqual(before, after);
});
