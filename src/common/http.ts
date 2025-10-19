import type { Request, Response, NextFunction, RequestHandler } from 'express';

export type AuthedRequest = Request & { user: any };
export type AuthedHandler = (
  req: AuthedRequest,
  res: Response,
  next: NextFunction
) => any;

export const asAuthedHandler =
  (fn: AuthedHandler): RequestHandler =>
  (req, res, next) =>
    fn(req as AuthedRequest, res, next);
