import type { Request, Response, NextFunction } from 'express';
import { getRedis } from './redis.js';
import { logger } from '../logger.js';

const client = getRedis();

// stable stringify for keys
const stableStringify = (obj: Record<string, any>) =>
  JSON.stringify(
    Object.keys(obj)
      .sort()
      .reduce((acc: any, k) => {
        acc[k] = (obj as any)[k];
        return acc;
      }, {} as any)
  );

export const cacheKey = ({
  prefix = 'http',
  path = '',
  query = {},
  userId = '',
}: any) => {
  const q = query && Object.keys(query).length ? `?${stableStringify(query)}` : '';
  const u = userId ? `:u:${userId}` : '';
  return `${prefix}${u}:${path}${q}`;
};

export const getJSON = async (key: string) => {
  const raw = await client.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    logger.warn({
      msg: 'cache JSON parse failed',
      key,
      error: (e as Error).message,
    });
    return null;
  }
};

export const setJSON = async (key: string, value: any, ttlSec = 60) => {
  const str = JSON.stringify(value);
  if (ttlSec > 0) return client.set(key, str, 'EX', ttlSec);
  return client.set(key, str);
};

export const del = (key: string) => client.del(key);

// CAUTION: SCAN + DEL is O(n). Use small prefixes or exact keys.
export const delByPrefix = async (prefix: string) => {
  const stream = client.scanStream({ match: `${prefix}*`, count: 100 });
  const pipeline = client.pipeline();
  let count = 0;

  for await (const keys of stream as any) {
    keys.forEach((k: string) => pipeline.del(k));
    count += keys.length;
  }
  if (count) await pipeline.exec();
  return count;
};

export const ping = () => client.ping();

export default function cache(opts: any = {}) {
  const { prefix = 'http', ttl = 60, varyByUser = false, keyFn } = opts;
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (req.method !== 'GET') return next();
      if (req.headers['x-bypass-cache'] === '1') return next();

      const userId = varyByUser && (req as any).user ? (req as any).user.id : '';
      const key = keyFn
        ? keyFn(req)
        : cacheKey({ prefix, path: req.path, query: req.query || {}, userId });

      const hit = await getJSON(key);
      if (hit) {
        return res.status(hit.code || 200).json(hit);
      }

      res.success = (data: any = null, message = 'OK', code = 200) => {
        const payload = { status: 'success', code, message, data };
        setJSON(key, payload, ttl).catch((e) =>
          logger.warn({ msg: 'cache set failed', key, err: e.message })
        );
        return res.status(code).json(payload);
      };

      return next();
    } catch {
      return next();
    }
  };
}
