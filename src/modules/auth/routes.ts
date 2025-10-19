import { Router } from 'express';
import { asyncHandler } from '../../common/middleware';
import { handleRegister, handleLogin, handleRefresh, handleLogout } from './handlers';
import { validate } from '../../common/validation';
import { loginSchema, registerSchema } from './schemas';
import { auth } from './middleware';

const authRouter: Router = Router();

authRouter.post('/register', validate(registerSchema), asyncHandler(handleRegister));
authRouter.post('/login', validate(loginSchema), asyncHandler(handleLogin));
authRouter.post('/refresh', auth(), asyncHandler(handleRefresh));
authRouter.post('/logout', auth(), asyncHandler(handleLogout));

export default authRouter;
