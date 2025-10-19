export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INTERNAL_ERROR'
  | 'BAD_REQUEST';

export type AppError = {
  code: AppErrorCode;
  message: string;
  details?: unknown;
  statusCode: number;
};

export const createError = (
  code: AppErrorCode,
  message: string,
  details?: unknown
): AppError => {
  const statusCodes: Record<AppErrorCode, number> = {
    VALIDATION_ERROR: 400,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    INTERNAL_ERROR: 500,
  };

  return {
    code,
    message,
    details,
    statusCode: statusCodes[code],
  };
};

export const ValidationError = (message: string, details?: unknown) =>
  createError('VALIDATION_ERROR', message, details);

export const UnauthorizedError = (message = 'Unauthorized') =>
  createError('UNAUTHORIZED', message);

export const ForbiddenError = (message = 'Forbidden') =>
  createError('FORBIDDEN', message);

export const NotFoundError = (message = 'Resource not found') =>
  createError('NOT_FOUND', message);

export const ConflictError = (message: string) => createError('CONFLICT', message);

export const InternalError = (message = 'Internal server error') =>
  createError('INTERNAL_ERROR', message);

export const BadRequestError = (message: string) => createError('BAD_REQUEST', message);
