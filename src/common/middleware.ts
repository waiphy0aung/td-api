import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../infra/logger';
import { AuthRequest } from './types';
import ApiError from './ApiError';

export const requestIdMiddleware = (req: Request, _res: Response, next: NextFunction) => {
  (req as AuthRequest).requestId = uuidv4();
  next();
};

export const errorConverter = (
  err: any,
  _req: Request,
  _res: Response,
  next: NextFunction
) => {
  let error = err;

  if (!(error instanceof ApiError)) {
    const statusCode = (error as any).statusCode || (error as any).status || 500;
    const message = (error as any).message || 'Error';
    error = new ApiError(statusCode, message, false, (err as any).stack);
  }

  if (error.name === 'ValidationError' && !error.statusCode) {
    error = new ApiError(400, error.message, true, err.stack);
  }

  next(error);
};

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const requestId = (req as AuthRequest).requestId || 'unknown';

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  logger.error({ statusCode, message, stack: err.stack });

  const payload = {
    status: 'error',
    code: statusCode,
    message,
    ...(process.env.NODE_ENV === 'development' && {
      stack: err.stack as string | undefined,
    }),
    requestId,
  };

  res.status(statusCode).json(payload);
};

export const asyncHandler = (fn: any) => (req: any, res: any, next: any) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export const notFoundHandler = (_req: Request, _res: Response, next: NextFunction) => {
  next(ApiError.notFound('Route not found'));
};

export default function responseEnvelope(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  res.success = (data: any = null, message = 'OK', code = 200) => {
    logger.info(message);
    return res.status(code).json({
      status: 'success',
      code,
      message,
      data,
    });
  };
  next();
}
