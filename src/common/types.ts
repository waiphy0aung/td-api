import { Request } from 'express';

export type AuthenticatedUser = {
  id: string;
  email: string | null;
  phone: string | null;
  name: string;
  role: 'USER' | 'ADMIN';
};

export type AuthRequest = Request & {
  user?: AuthenticatedUser;
  requestId?: string;
};

export type PaginatedResult<T> = {
  items: T[];
  nextCursor: string | null;
};
