(() => {
  const script = document.currentScript;
  const endpoint =
    script?.dataset.endpoint || `${window.location.origin}/api/telemetry`;
  const createSessionUuid = () =>
    typeof window.crypto?.randomUUID === "function"
      ? `sess_${window.crypto.randomUUID()}`
      : `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
  const sessionUuid =
    script?.dataset.sessionUuid ||
    window.localStorage.getItem("session_uuid") ||
    createSessionUuid();
  const buffer = [];
  const recentClicks = [];
  const flushIntervalMs = 5000;
  let lastMoveAt = 0;
  let pointerX = 0;
  let pointerY = 0;
  let sending = false;

  window.localStorage.setItem("session_uuid", sessionUuid);

  const record = (type, x, y, timestamp = Date.now()) => {
    buffer.push({
      type,
      x: Math.max(0, Math.round(x)),
      y: Math.max(0, Math.round(y)),
      timestamp,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
  };

  const maskInputValues = (value) => {
    if (Array.isArray(value)) return value.map(maskInputValues);
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, nestedValue]) => [
          key,
          key === "value" || key === "inputValue"
            ? "***"
            : maskInputValues(nestedValue),
        ]),
      );
    }
    return value;
  };

  const flush = async () => {
    if (sending || buffer.length === 0) return;
    sending = true;
    const events = buffer.splice(0, 1000);
    const payload = JSON.stringify(maskInputValues({ sessionUuid, events }));

    try {
      if (
        navigator.sendBeacon &&
        navigator.sendBeacon(
          endpoint,
          new Blob([payload], { type: "application/json" }),
        )
      ) {
        return;
      }
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
        credentials: "omit",
      });
      if (!response.ok) throw new Error(`Telemetry request failed: ${response.status}`);
    } catch (error) {
      buffer.unshift(...events);
      console.error("UX telemetry delivery failed:", error);
    } finally {
      sending = false;
    }
  };

  window.addEventListener(
    "mousemove",
    (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      const now = Date.now();
      if (now - lastMoveAt >= 100) {
        record("mousemove", pointerX, pointerY, now);
        lastMoveAt = now;
      }
    },
    { passive: true },
  );

  window.addEventListener(
    "click",
    (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      const timestamp = Date.now();
      record("click", pointerX, pointerY, timestamp);
      recentClicks.push({ x: pointerX, y: pointerY, timestamp });

      while (
        recentClicks.length &&
        timestamp - recentClicks[0].timestamp > 400
      ) {
        recentClicks.shift();
      }
      const nearbyClicks = recentClicks.filter(
        (click) => Math.hypot(click.x - pointerX, click.y - pointerY) <= 50,
      );
      if (nearbyClicks.length >= 3) {
        record("rage_click", pointerX, pointerY, timestamp);
        recentClicks.length = 0;
      }
    },
    { passive: true },
  );

  window.addEventListener(
    "scroll",
    () => record("scroll", pointerX, pointerY),
    { passive: true },
  );

  window.setInterval(() => void flush(), flushIntervalMs);
  window.addEventListener("pagehide", () => void flush());
})();
