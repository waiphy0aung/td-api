import Redis, { Redis as RedisClient } from 'ioredis';
import { config } from '../../config';
import { logger } from '../logger';

let redis: RedisClient | undefined;

export const getRedis = (): RedisClient => {
  if (redis) return redis;

  const instance: RedisClient = new Redis(config.redisUrl, {
    maxRetriesPerRequest: null,
    lazyConnect: true,
    reconnectOnError: (err: Error) => {
      logger.warn({ msg: 'Redis reconnectOnError', err: err.message });
      return true;
    },
  });
  redis = instance;

  instance.on('connect', () => logger.info('Redis connecting...'));
  instance.on('ready', () => logger.info('Redis ready'));
  instance.on('error', (err: any) =>
    logger.error({ msg: 'Redis error', err: (err as Error).message })
  );
  instance.on('end', () => logger.warn('Redis connection closed'));

  return instance;
};

export const connectRedis = async () => {
  const client = getRedis();
  if (client.status === 'wait' || client.status === 'end') {
    await (client as any).connect?.();
  }
  return client;
};

export const quitRedis = async () => {
  if (!redis) return;
  try {
    await redis.quit();
  } catch {
    redis.disconnect();
  }
};
