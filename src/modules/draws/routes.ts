import { Router } from 'express';
import { asyncHandler } from '../../common/middleware';
import { handleGetToday, handleGetHistory } from './handlers';
import { validate } from '../../common/validation';
import { correctDrawSchema, historyQuerySchema } from './schemas';
import cache from '../../infra/cache/cache';
import { CACHE_TTL } from '../../config';

const drawRouter: Router = Router();

drawRouter.get(
  '/today',
  validate(historyQuerySchema),
  cache({ prefix: 'draw:today', ttl: CACHE_TTL.DRAWS_TODAY }),
  asyncHandler(handleGetToday)
);

drawRouter.get(
  '/history',
  validate(correctDrawSchema),
  cache({ prefix: 'draw:history', ttl: CACHE_TTL.DRAWS_HISTORY }),
  asyncHandler(handleGetHistory)
);

export default drawRouter;
