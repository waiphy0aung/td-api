import { Router } from 'express';
import { asyncHandler } from '../../common/middleware';
import { auth } from '../auth/middleware';
import { handleCorrectDraw } from '../draws/handlers';

const adminRouter: Router = Router();

adminRouter.use(auth(['ADMIN']));

adminRouter.post('/draws/correct', asyncHandler(handleCorrectDraw));

export default adminRouter;
