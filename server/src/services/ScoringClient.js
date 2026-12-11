import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const protoPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../proto/ml.proto');

/**
 * Adapter / Anti-Corruption Layer: единственное место на сервере,
 * знающее формат запроса/ответа ml-service (Model-as-a-Service).
 * Сначала gRPC (если заданы узлы), затем REST. HTTPS допускается с локальным CA.
 */
export class ScoringClient {
  /**
   * @param {{ mlUrl: string, serviceKey: string, timeoutMs?: number, fetchImpl?: typeof fetch, grpcTargets?: string[], tlsCaPath?: string, tlsInsecure?: boolean }} opts
   */
  constructor({
    mlUrl,
    serviceKey,
    timeoutMs = 2000,
    fetchImpl = fetch,
    grpcTargets = [],
    tlsCaPath = '',
    tlsInsecure = false,
  }) {
    this.mlUrl = mlUrl.replace(/\/$/, '');
    this.serviceKey = serviceKey;
    this.timeoutMs = timeoutMs;
    this.fetchImpl = fetchImpl;
    this.grpcTargets = grpcTargets.filter(Boolean);
    this.tlsCaPath = tlsCaPath;
    this.tlsInsecure = tlsInsecure;
    this.grpcCursor = 0;
    this.grpcClients = new Map();
  }

  /**
   * @param {Record<string, number>} features
   * @param {string} [modelVersion]
   * @returns {Promise<{ p_abandon: number, model_version: string, importances: Record<string, number> }>}
   */
  async predict(features, modelVersion = 'active') {
    if (this.grpcTargets.length) {
      try {
        return await this.predictGrpc(features, modelVersion);
      } catch (err) {
        if (err.retryable === false) throw err;
      }
    }
    return this.predictHttp(features, modelVersion);
  }

  async predictGrpc(features, modelVersion) {
    const grpc = await import('@grpc/grpc-js');
    const protoLoader = await import('@grpc/proto-loader');
    const target = this.grpcTargets[this.grpcCursor % this.grpcTargets.length];
    this.grpcCursor += 1;
    let client = this.grpcClients.get(target);
    if (!client) {
      const def = protoLoader.loadSync(protoPath, { keepCase: true, longs: String, defaults: true, oneofs: true });
      const pkg = grpc.loadPackageDefinition(def).efa;
      let creds = grpc.credentials.createInsecure();
      if (this.tlsCaPath && fs.existsSync(this.tlsCaPath)) {
        creds = grpc.credentials.createSsl(fs.readFileSync(this.tlsCaPath));
      }
      client = new pkg.ml.v1.Predictor(target, creds, {
        'grpc.ssl_target_name_override': 'localhost',
        'grpc.default_authority': 'localhost',
      });
      this.grpcClients.set(target, client);
    }
    const body = await new Promise((resolve, reject) => {
      client.Predict({ model_version: modelVersion, features }, { deadline: Date.now() + this.timeoutMs }, (err, res) => {
        if (err) reject(err);
        else resolve(res);
      });
    });
    return {
      p_abandon: body.p_abandon,
      model_version: body.model_version,
      importances: body.importances || {},
    };
  }

  async predictHttp(features, modelVersion = 'active') {
    if (this.mlUrl.startsWith('https:')) return this.predictHttps(features, modelVersion);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
    const init = {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-service-key': this.serviceKey,
      },
      body: JSON.stringify({ model_version: modelVersion, features }),
      signal: ctrl.signal,
    };
    try {
      const res = await this.fetchImpl(`${this.mlUrl}/v1/predict`, init);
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

  predictHttps(features, modelVersion) {
    const body = JSON.stringify({ model_version: modelVersion, features });
    const ca = this.tlsCaPath && fs.existsSync(this.tlsCaPath) ? fs.readFileSync(this.tlsCaPath) : undefined;
    return new Promise((resolve, reject) => {
      const req = https.request(this.mlUrl + '/v1/predict', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(body),
          'x-service-key': this.serviceKey,
        },
        rejectUnauthorized: !this.tlsInsecure,
        ca,
        timeout: this.timeoutMs,
      }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString();
          const status = res.statusCode || 500;
          if (status === 400 || status === 401) {
            const err = new Error(status === 400 ? 'bad_features' : 'unauthorized');
            err.retryable = false;
            reject(err);
            return;
          }
          if (status >= 300) {
            const err = new Error(`ml_http_${status}`);
            err.retryable = true;
            reject(err);
            return;
          }
          try { resolve(JSON.parse(text)); } catch (err) { reject(err); }
        });
      });
      req.on('timeout', () => req.destroy(Object.assign(new Error('ml_timeout'), { retryable: true })));
      req.on('error', (err) => {
        if (err.retryable === undefined) err.retryable = true;
        reject(err);
      });
      req.end(body);
    });
  }
}
