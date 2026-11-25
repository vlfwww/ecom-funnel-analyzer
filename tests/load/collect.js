import http from 'k6/http';
import { check, sleep } from 'k6';
import { uuidv4 } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

// LT-01: 1000 соединений, p95 ≤ 100 мс, ошибок < 1 %
export const options = {
  scenarios: {
    collect: {
      executor: 'constant-vus',
      vus: 1000,
      duration: '30s',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<100'],
    http_req_failed: ['rate<0.01'],
  },
};

const KEY = __ENV.PROJECT_KEY || 'efa-demo-key-show-once-not-secret-in-prod';
const BASE = __ENV.BASE_URL || 'http://127.0.0.1:5000';

export default function () {
  const body = JSON.stringify({
    sessionId: uuidv4(),
    seq: 0,
    page: { url: '/checkout', viewportW: 1440, viewportH: 800, docW: 1440, docH: 2000 },
    events: [{ type: 'click', t: 1, x: 10, y: 10, target: 'a' }],
  });
  const res = http.post(`${BASE}/api/v1/collect`, body, {
    headers: {
      'Content-Type': 'application/json',
      'X-Project-Key': KEY,
      Origin: 'http://localhost:5173',
    },
  });
  check(res, { '202': (r) => r.status === 202 || r.status === 429 });
  sleep(0.01);
}
