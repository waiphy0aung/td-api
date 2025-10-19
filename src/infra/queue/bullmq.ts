import { Queue, Worker, Job } from 'bullmq';
import { getRedis } from '../cache/redis';
import { logger } from '../logger';

type QueueName = 'draw-ingestion' | 'push-notifications';

type JobData = {
  'draw-ingestion': { force?: boolean };
  'push-notifications': { event: string; payload: unknown };
};

const queues = new Map<QueueName, Queue>();

export const initQueue = <T extends QueueName>(name: T): Queue<JobData[T]> => {
  if (!queues.has(name)) {
    const queue = new Queue<JobData[T]>(name, {
      connection: getRedis(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    });

    queues.set(name, queue);
    logger.info(`Queue initialized: ${name}`);
  }

  return queues.get(name) as Queue<JobData[T]>;
};

export const addJob = async <T extends QueueName>(
  queueName: T,
  data: JobData[T],
  opts?: { delay?: number }
): Promise<void> => {
  const queue = initQueue(queueName);
  await queue.add(queueName, data, opts);
};

export const createWorker = <T extends QueueName>(
  queueName: T,
  processor: (job: Job<JobData[T]>) => Promise<void>
): Worker<JobData[T]> => {
  const worker = new Worker<JobData[T]>(queueName, processor, {
    connection: getRedis(),
  });

  worker.on('completed', (job) => {
    logger.info(`Job completed: ${queueName}`, { jobId: job.id });
  });

  worker.on('failed', (job, err) => {
    logger.error(`Job failed: ${queueName}`, {
      jobId: job?.id,
      error: err.message,
    });
  });

  logger.info(`Worker started: ${queueName}`);
  return worker;
};
