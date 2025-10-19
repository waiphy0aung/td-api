import { Router } from 'express';
import { asyncHandler } from '../../common/middleware';
import { auth } from '../auth/middleware';
import { handleCreateBet, handleListBets, handleGetBet } from './handlers';
import { validate } from '../../common/validation';
import { createBetSchema, listBetsQuerySchema } from './schemas';
import cache from '../../infra/cache/cache';
import { CACHE_TTL } from '../../config';

const betRouter: Router = Router();

betRouter.use(auth());

betRouter.post('/', validate(createBetSchema), asyncHandler(handleCreateBet));

betRouter.get('/', validate(listBetsQuerySchema), asyncHandler(handleListBets));

betRouter.get(
  '/:id',
  cache({ prefix: 'bet:detail', ttl: CACHE_TTL.BET_DETAIL }),
  asyncHandler(handleGetBet)
);

export default betRouter;
