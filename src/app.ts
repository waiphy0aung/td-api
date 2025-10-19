import express, { Application } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { config } from './config';
import responseEnvelope, {
  requestIdMiddleware,
  errorHandler,
  notFoundHandler,
  errorConverter,
} from './common/middleware';
import authRouter from './modules/auth/routes';
import { logger } from './infra/logger';
import userRouter from './modules/users/routes';
import drawRouter from './modules/draws/routes';
import betRouter from './modules/bets/routes';
import deviceRouter from './modules/devices/routes';
import adminRouter from './modules/admin/routes';
import { createAdminWalletRoutes, createWalletRoutes } from './modules/wallet/routes';

export const createApp = (): Application => {
  const app = express();

  // Security middleware
  app.use(helmet());
  app.use(
    cors({
      origin: config.allowedOrigins,
      credentials: true,
    })
  );

  // Rate limiting
  const limiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use(limiter);

  // Stricter rate limit for auth routes
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
  });

  // Stricter rate limit for wallet deposit/withdrawal
  const walletLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10, // 10 requests per hour
    message: 'Too many wallet requests, please try again later',
  });

  // Body parsing
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Request ID
  app.use(requestIdMiddleware);
  app.use(responseEnvelope);

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // API routes
  app.use('/auth', authLimiter, authRouter);
  app.use('/users', userRouter);
  app.use('/draws', drawRouter);
  app.use('/bets', betRouter);
  app.use('/devices', deviceRouter);
  app.use('/wallet', walletLimiter, createWalletRoutes());
  app.use('/admin', adminRouter);
  app.use('/admin/wallet', createAdminWalletRoutes());

  // Swagger docs
  if (config.nodeEnv !== 'production') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const swaggerDocument = require('../swagger.json');
      app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
      logger.info('Swagger UI available at /docs');
    } catch {
      logger.warn('Swagger document not found, run npm run swagger:generate');
    }
  }

  // Error handling
  app.use(notFoundHandler);
  app.use(errorConverter);
  app.use(errorHandler);

  return app;
};
