import { AuthenticatedUser } from '../common/types';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: AuthenticatedUser;
    }
    interface Response {
      success: (data?: any, message?: string, code?: number) => Response;
    }
  }
}

export {};
