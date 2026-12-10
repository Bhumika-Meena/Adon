import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { csrfProtection } from './middleware/csrf';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestIdMiddleware } from './middleware/requestId';
import { createAdminRouter } from './modules/admin/admin.routes';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createDashboardRouter } from './modules/dashboard/dashboard.routes';
import { createEventsRouter } from './modules/events/events.routes';
import { createPublicEventsRouter } from './modules/public-events/publicEvents.routes';
import { checkDatabaseHealth } from './utils/prisma';

export function createApp() {
  const app = express();

  if (env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: env.WEB_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(csrfProtection);

  app.get('/api/v1/health', async (_req, res, next) => {
    try {
      const database = await checkDatabaseHealth();
      res.status(200).json({
        success: true,
        data: {
          status: 'ok',
          service: 'event-platform-api',
          environment: env.NODE_ENV,
          timestamp: new Date().toISOString(),
          database,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1/admin', createAdminRouter());
  app.use('/api/v1/dashboard', createDashboardRouter());
  app.use('/api/v1/events', createEventsRouter());
  app.use('/api/v1/public/events', createPublicEventsRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
