import dotenv from 'dotenv';
import fs from 'fs';
if (fs.existsSync('.env.local')) {
  dotenv.config({ path: '.env.local' });
} else {
  dotenv.config();
}
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { getDb } from './server/db.js';
import { authRouter } from './server/routes/auth.routes.js';
import { playersRouter } from './server/routes/players.routes.js';
import { parentsRouter } from './server/routes/parents.routes.js';
import { sessionsRouter } from './server/routes/sessions.routes.js';
import { attendanceRouter } from './server/routes/attendance.routes.js';
import { packagesRouter } from './server/routes/packages.routes.js';
import { paymentsRouter } from './server/routes/payments.routes.js';
import { evaluationsRouter } from './server/routes/evaluations.routes.js';
import { evaluationSettingsRouter } from './server/routes/evaluation_settings.routes.js';
import { settingsRouter } from './server/routes/settings.routes.js';
import { featuresRouter } from './server/routes/features.routes.js';
import { dashboardRouter } from './server/routes/dashboard.routes.js';
import { auditRouter } from './server/routes/audit.routes.js';
import { aiRouter } from './server/routes/ai.routes.js';
import { parentAuthRouter } from './server/routes/parent-auth.routes.js';
import { parentPortalRouter } from './server/routes/parent-portal.routes.js';

async function startServer() {
  // Initialize Database
  await getDb();
  console.log('[Sary’s Club] Relational Database Initialized Successfully.');

  const app = express();
  const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

  // Middlewares
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // API Routes
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', app: "Sary's Club", timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/players', playersRouter);
  app.use('/api/parents', parentsRouter);
  app.use('/api/sessions', sessionsRouter);
  app.use('/api/attendance', attendanceRouter);
  app.use('/api/packages', packagesRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/evaluations', evaluationsRouter);
  app.use('/api/evaluation-settings', evaluationSettingsRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/features', featuresRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/audit-logs', auditRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/parent-auth', parentAuthRouter);
  app.use('/api/parent-portal', parentPortalRouter);

  // Global Error Handler for API
  app.use('/api', (err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('[API Error]:', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal Server Error',
    });
  });

  // Vite Middleware (Development) vs Static Serving (Production)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Sary’s Club] Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Sary’s Club] Fatal startup error:', err);
  process.exit(1);
});
