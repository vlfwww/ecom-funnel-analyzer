import {
  createRageDetector,
  isDeadClick,
  maskInput,
  createThrottle,
  createBuffer,
} from './detectors.js';

(function initEfaTracker(global) {
  const script = document.currentScript;
  const apiKey = script?.getAttribute('data-key');
  const endpoint =
    script?.getAttribute('data-endpoint') ||
    `${location.origin}/api/v1/collect`;
  if (!apiKey) {
    console.warn('[efa-tracker] data-key is required');
    return;
  }

  const SESSION_KEY = 'efa_session_id';
  let sessionId = sessionStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, sessionId);
  }
  const started = performance.now();
  const rage = createRageDetector();
  const throttleMove = createThrottle(100);
  const throttleScroll = createThrottle(200);

  function nowT() {
    return Math.round(performance.now() - started);
  }

  function pageMeta() {
    return {
      url: location.pathname + location.search,
      viewportW: window.innerWidth,
      viewportH: window.innerHeight,
      docW: document.documentElement.scrollWidth,
      docH: document.documentElement.scrollHeight,
    };
  }

  function selectorOf(el) {
    if (!el || el === document.body) return 'body';
    if (el.id) return `#${el.id}`;
    const tag = el.tagName?.toLowerCase() || 'node';
    const cls = el.classList?.[0] ? `.${el.classList[0]}` : '';
    return `${tag}${cls}`;
  }

  async function send(batch) {
    const body = JSON.stringify({
      sessionId,
      seq: batch.seq,
      page: pageMeta(),
      events: batch.events,
    });
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-project-key': apiKey,
      },
      body,
      keepalive: true,
    });
    if (!res.ok) throw new Error(`collect ${res.status}`);
  }

  const buffer = createBuffer({ send, maxEvents: 100, flushMs: 5000 });
  buffer.start();

  function push(ev) {
    buffer.add(ev);
  }

  document.addEventListener(
    'click',
    (e) => {
      const t = nowT();
      const x = e.clientX + window.scrollX;
      const y = e.clientY + window.scrollY;
      const target = selectorOf(e.target);
      push({ type: 'click', t, x, y, target });
      if (rage.push({ x, y, t })) {
        push({ type: 'rage_click', t, x, y, target });
      }

      const el = e.target;
      const tag = el?.tagName || 'DIV';
      const role = el?.getAttribute?.('role');
      const hasOnclick = Boolean(el?.onclick) || el?.hasAttribute?.('onclick');
      if (!isDeadClick({ tag, role, hasOnclick, mutatedAfterMs: 0 })) return;

      let mutated = false;
      const mo = new MutationObserver(() => {
        mutated = true;
      });
      mo.observe(document.body, { childList: true, subtree: true, attributes: true });
      setTimeout(() => {
        mo.disconnect();
        if (isDeadClick({ tag, role, hasOnclick, mutatedAfterMs: mutated ? 100 : null })) {
          push({ type: 'dead_click', t: nowT(), x, y, target });
        }
      }, 500);
    },
    true,
  );

  document.addEventListener(
    'mousemove',
    (e) => {
      const t = nowT();
      if (!throttleMove(t)) return;
      push({
        type: 'mousemove',
        t,
        x: e.clientX + window.scrollX,
        y: e.clientY + window.scrollY,
        target: 'document',
      });
    },
    { passive: true },
  );

  document.addEventListener(
    'scroll',
    () => {
      const t = nowT();
      if (!throttleScroll(t)) return;
      push({
        type: 'scroll',
        t,
        x: window.scrollX,
        y: window.scrollY,
        target: 'window',
      });
    },
    { passive: true },
  );

  document.addEventListener(
    'input',
    (e) => {
      const el = e.target;
      if (!el || !('value' in el)) return;
      // value НИКОГДА не читается — маскирование принудительное
      const fieldId = el.id || el.name || selectorOf(el);
      const masked = maskInput(fieldId, el.type || el.tagName?.toLowerCase() || 'text');
      push({ ...masked, t: nowT(), x: 0, y: 0, target: fieldId });
    },
    true,
  );

  function setFunnelStep(step) {
    push({ type: 'pageview', t: nowT(), x: 0, y: 0, target: `funnel:${step}`, step });
  }

  push({ type: 'pageview', t: 0, x: 0, y: 0, target: location.pathname, step: 1 });

  function flushBeacon() {
    // остаток через sendBeacon
    const size = buffer.size;
    if (!size) return;
    buffer.flush().catch(() => {
      /* offline — останется в буфере next page */
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushBeacon();
  });
  window.addEventListener('pagehide', flushBeacon);

  global.EfaTracker = { sessionId, setFunnelStep, flush: () => buffer.flush() };
})(typeof window !== 'undefined' ? window : globalThis);
