// Circuit Breaker: после threshold подряд неудач вызовы блокируются на cooldownMs.
export function createBreaker({ threshold = 5, cooldownMs = 30000, now = Date.now } = {}) {
  let failures = 0; let openedAt = null;
  return {
    get state() {
      if (openedAt === null) return 'closed';
      return now() - openedAt >= cooldownMs ? 'half-open' : 'open';
    },
    allow() { return this.state !== 'open'; },
    success() { failures = 0; openedAt = null; },
    failure() { failures++; if (failures >= threshold || this.state === 'half-open') openedAt = now(); },
  };
}
