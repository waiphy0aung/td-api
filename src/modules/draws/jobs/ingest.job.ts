import { Job } from 'bullmq';
import { createWorker } from '../../../infra/queue/bullmq';
import { createMockProvider } from '../providers/mock.provider';
import { upsertDraw } from '../service';
import { logger } from '../../../infra/logger';

const provider = createMockProvider();

export const startDrawIngestionWorker = () => {
  return createWorker('draw-ingestion', async (job: Job) => {
    logger.info('Starting draw ingestion', { jobId: job.id });

    try {
      const results = await provider.fetchLatest();

      for (const result of results) {
        await upsertDraw(result);
      }

      logger.info('Draw ingestion completed', {
        jobId: job.id,
        count: results.length,
      });
    } catch (error) {
      logger.error('Draw ingestion failed', {
        jobId: job.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  });
};
