import { Request, Response, NextFunction } from 'express';
import { getUserById, verifyToken } from './service';
import ApiError from '../../common/ApiError';
import { AuthedRequest } from '../../common/http';

const extractToken = (req: Request) => {
  const auth = (req.headers as any).authorization || (req.headers as any).Authorization;
  if (auth && typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7);
  }
  return req.cookies.token;
};

export const auth =
  (roles: string[] = []) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const token = extractToken(req);
      if (!token) throw ApiError.unauthorized('Missing token');

      const payload = verifyToken(token);
      const user = await getUserById(payload.userId);

      if (roles.length && !roles.includes((user as any).role)) {
        throw ApiError.forbidden('Insufficient permissions');
      }

      (req as AuthedRequest).user = user as any;
      next();
    } catch (err: any) {
      if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
        return next(ApiError.unauthorized('Invalid or expired token'));
      }
      next(err);
    }
  };
