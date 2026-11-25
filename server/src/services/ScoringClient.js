/**
 * Adapter / Anti-Corruption Layer: единственное место на сервере,
 * знающее формат запроса/ответа ml-service (Model-as-a-Service).
 */
export class ScoringClient {
  /**
   * @param {{ mlUrl: string, serviceKey: string, timeoutMs?: number, fetchImpl?: typeof fetch }} opts
   */
  constructor({ mlUrl, serviceKey, timeoutMs = 2000, fetchImpl = fetch }) {
    this.mlUrl = mlUrl.replace(/\/$/, '');
    this.serviceKey = serviceKey;
    this.timeoutMs = timeoutMs;
    this.fetchImpl = fetchImpl;
  }

  /**
   * @param {Record<string, number>} features
   * @param {string} [modelVersion]
   * @returns {Promise<{ p_abandon: number, model_version: string, importances: Record<string, number> }>}
   */
  async predict(features, modelVersion = 'active') {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
    try {
      const res = await this.fetchImpl(`${this.mlUrl}/v1/predict`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-service-key': this.serviceKey,
        },
        body: JSON.stringify({ model_version: modelVersion, features }),
        signal: ctrl.signal,
      });
      if (res.status === 400) {
        const err = new Error('bad_features');
        err.code = 'BAD_FEATURES';
        err.retryable = false;
        throw err;
      }
      if (res.status === 401) {
        const err = new Error('unauthorized');
        err.code = 'UNAUTHORIZED';
        err.retryable = false;
        throw err;
      }
      if (!res.ok) {
        const err = new Error(`ml_http_${res.status}`);
        err.retryable = true;
        throw err;
      }
      return await res.json();
    } catch (err) {
      if (err.name === 'AbortError') {
        const e = new Error('ml_timeout');
        e.retryable = true;
        throw e;
      }
      if (err.retryable === undefined) err.retryable = true;
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}
