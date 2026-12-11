import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { requireAuth, requireCabinet, requireAdmin, requireRole } from './middleware/auth.js';
import { createAuthController } from './controllers/authController.js';
import { createProductController } from './controllers/productController.js';
import { createOrderController } from './controllers/orderController.js';
import { createCollectController } from './controllers/collectController.js';
import { createProjectController } from './controllers/projectController.js';
import { createSessionController } from './controllers/sessionController.js';
import { createAnalyticsController } from './controllers/analyticsController.js';
import { createUserController } from './controllers/userController.js';
import { createAssistantController } from './controllers/assistantController.js';
import { createReportController } from './controllers/reportController.js';
import { createQualityController } from './controllers/qualityController.js';

/**
 * Фабрика приложения для тестов и продакшена.
 * @param {{ pool: import('pg').Pool, corsOrigins?: string[] }} opts
 */
export function createApp({ pool, corsOrigins } = {}) {
  if (!pool) throw new Error('createApp requires pool');

  const app = express();
  const origins = new Set([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:8080',
    'http://localhost:8090',
    ...(corsOrigins || []),
    ...(process.env.CLIENT_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
  ]);

  // cross-origin: трекер и API грузятся с другого origin (Vite :5173 → API :5000)
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginEmbedderPolicy: false,
    }),
  );
  // 500kb: пакеты телеметрии + сжатый data-URL аватара в профиле
  app.use(express.json({ limit: '1mb' }));
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || origins.has(origin) || origin.includes('shop.test')) {
          return cb(null, true);
        }
        // /collect проверяет Origin отдельно по домену проекта
        return cb(null, true);
      },
      credentials: true,
    }),
  );

  const auth = createAuthController({ pool });
  const products = createProductController({ pool });
  const orders = createOrderController({ pool });
  const collect = createCollectController({ pool });
  const projects = createProjectController({ pool });
  const sessions = createSessionController({ pool });
  const analytics = createAnalyticsController({ pool });
  const users = createUserController({ pool });
  const assistant = createAssistantController({ pool });
  const reports = createReportController({ pool });
  const quality = createQualityController({ pool });

  const loginLimiter = rateLimit({
    windowMs: 60_000,
    max: Number(process.env.LOGIN_RATE_LIMIT || 10),
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'too_many_requests' },
  });

  const collectLimiter = rateLimit({
    windowMs: 60_000,
    max: Number(process.env.COLLECT_RATE_LIMIT || 600),
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.get('x-project-key') || req.ip || 'anon',
    validate: false,
    message: { error: 'too_many_requests' },
    handler: (req, res) => res.status(429).json({ error: 'too_many_requests' }),
  });

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/metrics', (req, res, next) => quality.metrics(req, res).catch(next));

  // Отдача собранного трекера (для data-key встраивания с любого origin магазина)
  app.get('/tracker.js', async (_req, res) => {
    try {
      const { readFile } = await import('node:fs/promises');
      const { fileURLToPath } = await import('node:url');
      const path = await import('node:path');
      const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tracker/dist/tracker.js');
      const js = await readFile(root, 'utf8');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.type('application/javascript').send(js);
    } catch {
      res.status(404).type('text/plain').send('tracker not built; run npm run build in /tracker');
    }
  });

  app.post('/api/auth/register', (req, res, next) => auth.register(req, res).catch(next));
  app.post('/api/auth/login', loginLimiter, (req, res, next) => auth.login(req, res).catch(next));
  app.get('/api/auth/me', requireAuth, (req, res, next) => auth.me(req, res).catch(next));
  app.patch('/api/auth/profile', requireAuth, (req, res, next) => auth.updateProfile(req, res).catch(next));
  app.post('/api/auth/password', requireAuth, (req, res, next) => auth.changePassword(req, res).catch(next));

  app.get('/api/products', (req, res, next) => products.list(req, res).catch(next));
  app.get('/api/products/:id', (req, res, next) => products.getOne(req, res).catch(next));
  app.post('/api/products', requireAuth, requireAdmin, (req, res, next) => products.create(req, res).catch(next));
  app.patch('/api/products/:id', requireAuth, requireAdmin, (req, res, next) => products.update(req, res).catch(next));
  app.delete('/api/products/:id', requireAuth, requireAdmin, (req, res, next) => products.remove(req, res).catch(next));

  app.post('/api/orders', requireAuth, requireRole('client', 'admin'), (req, res, next) => orders.place(req, res).catch(next));
  app.get('/api/orders/my', requireAuth, (req, res, next) => orders.myOrders(req, res).catch(next));
  app.get('/api/orders', requireAuth, requireAdmin, (req, res, next) => orders.listAll(req, res).catch(next));
  app.get('/api/orders/:id', requireAuth, (req, res, next) => orders.getOne(req, res).catch(next));
  app.patch('/api/orders/:id/status', requireAuth, requireAdmin, (req, res, next) => orders.updateStatus(req, res).catch(next));

  app.post('/api/v1/collect', collectLimiter, (req, res, next) => collect.collect(req, res).catch(next));

  app.get('/api/projects', requireAuth, requireCabinet, (req, res, next) => projects.list(req, res).catch(next));
  app.post('/api/projects', requireAuth, requireCabinet, (req, res, next) => projects.create(req, res).catch(next));
  app.get('/api/projects/:id/sessions', requireAuth, requireCabinet, (req, res, next) => sessions.listByProject(req, res).catch(next));
  app.get('/api/projects/:id/heatmap', requireAuth, requireCabinet, (req, res, next) => sessions.heatmap(req, res).catch(next));

  app.get('/api/sessions/:id', requireAuth, requireCabinet, (req, res, next) => sessions.getOne(req, res).catch(next));
  app.get('/api/sessions/:id/events', requireAuth, requireCabinet, (req, res, next) => sessions.events(req, res).catch(next));

  app.get('/api/analytics/summary', requireAuth, requireCabinet, (req, res, next) => analytics.summary(req, res).catch(next));
  app.get('/api/analytics/economics', requireAuth, requireCabinet, (req, res, next) => quality.economics(req, res).catch(next));
  app.get('/api/analytics/research', requireAuth, requireCabinet, (req, res, next) => quality.research(req, res).catch(next));
  app.get('/api/ops/status', requireAuth, requireCabinet, (req, res, next) => quality.status(req, res).catch(next));
  app.get('/api/alerts', requireAuth, requireCabinet, (req, res, next) => quality.alerts(req, res).catch(next));
  app.post('/api/sessions/:id/feedback', requireAuth, requireCabinet, (req, res, next) => quality.feedback(req, res).catch(next));
  app.post('/api/scoring/reprocess', requireAuth, requireCabinet, (req, res, next) => quality.reprocess(req, res).catch(next));
  app.get('/api/reports/templates', requireAuth, requireCabinet, (req, res, next) => reports.templates(req, res).catch(next));
  app.get('/api/reports', requireAuth, requireCabinet, (req, res, next) => reports.list(req, res).catch(next));
  app.post('/api/reports', requireAuth, requireCabinet, (req, res, next) => reports.create(req, res).catch(next));
  app.get('/api/reports/:id/pdf', requireAuth, requireCabinet, (req, res, next) => quality.pdf(req, res).catch(next));
  app.post('/api/assistant', requireAuth, requireCabinet, (req, res, next) => assistant.chat(req, res).catch(next));

  app.get('/api/users', requireAuth, requireAdmin, (req, res, next) => users.list(req, res).catch(next));
  app.patch('/api/users/:id', requireAuth, requireAdmin, (req, res, next) => users.updateRole(req, res).catch(next));

  app.use((err, _req, res, _next) => {
    console.error(err.message);
    res.status(500).json({ error: 'internal' });
  });

  return app;
}
