import http from 'http';
import { config } from './config';
import { createApp } from './app';
import { initPrisma, disconnectPrisma } from './infra/database/prisma';
import { initSocketIO } from './infra/realtime/socket';
import { initQueue, addJob } from './infra/queue/bullmq';
import { startDrawIngestionWorker } from './modules/draws/jobs/ingest.job';
import { logger } from './infra/logger';
import { connectRedis, quitRedis } from './infra/cache/redis';

const startServer = async () => {
  try {
    // Initialize infrastructure
    logger.info('Initializing infrastructure...');
    initPrisma();
    await connectRedis();

    // Initialize queues
    initQueue('draw-ingestion');
    initQueue('push-notifications');

    // Start workers
    startDrawIngestionWorker();

    // Schedule draw ingestion (every 10 minutes during draw windows)
    setInterval(
      async () => {
        const now = new Date();
        const hour = now.getHours();
        const minute = now.getMinutes();
        const time = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;

        // Check if within draw windows
        const isMorning =
          time >= config.drawWindows.morning.start &&
          time <= config.drawWindows.morning.end;
        const isAfternoon =
          time >= config.drawWindows.afternoon.start &&
          time <= config.drawWindows.afternoon.end;

        if (isMorning || isAfternoon) {
          await addJob('draw-ingestion', {});
        }
      },
      10 * 60 * 1000
    ); // Every 10 minutes

    // Create Express app
    const app = createApp();

    // Create HTTP server
    const server = http.createServer(app);

    // Initialize Socket.IO
    initSocketIO(server);

    // Start server
    server.listen(config.port, () => {
      logger.info(`Server started on port ${config.port}`);
      logger.info(`Environment: ${config.nodeEnv}`);
      logger.info(`Timezone: ${config.tz}`);
    });

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      logger.info(`${signal} received, shutting down gracefully...`);
      server.close(async () => {
        await disconnectPrisma();
        await quitRedis();
        logger.info('Server closed');
        process.exit(0);
      });

      // Force shutdown after 10s
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.log(error);
    logger.error('Failed to start server', { error });
    process.exit(1);
  }
};

startServer();
