import { Router } from 'express';
import { asyncHandler } from '../../common/middleware';
import { auth } from '../auth/middleware';
import { handleGetMe, handleUpdateMe } from './handlers';
import { validate } from '../../common/validation';
import { updateProfileSchema } from './schemas';
import cache from '../../infra/cache/cache';

const userRouter: Router = Router();

userRouter.use(auth());

userRouter.get(
  '/me',
  cache({ prefix: 'users:me', ttl: 300, varyByUser: true }),
  asyncHandler(handleGetMe)
);

userRouter.patch('/me', validate(updateProfileSchema), asyncHandler(handleUpdateMe));

export default userRouter;
