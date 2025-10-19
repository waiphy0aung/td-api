import { Router } from 'express';
import { asyncHandler } from '../../common/middleware';
import { auth } from '../auth/middleware';
import { handleRegisterDevice } from './handlers';
import { validate } from '../../common/validation';
import { registerDeviceSchema } from './schemas';

const deviceRouter: Router = Router();

deviceRouter.use(auth());
deviceRouter.post(
  '/',
  validate(registerDeviceSchema),
  asyncHandler(handleRegisterDevice)
);

export default deviceRouter;
