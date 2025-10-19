import { User } from '@prisma/client';
import { hash, compare } from 'bcrypt';
import { sign, verify } from 'jsonwebtoken';
import crypto from 'crypto';
import { getPrisma } from '../../infra/database/prisma';
import { config } from '../../config';
import { AuthenticatedUser } from '../../common/types';
import { logger } from '../../infra/logger';
import ApiError from '../../common/ApiError';
import { initializeWallet } from '../wallet/service';

type RegisterInput = {
  email?: string;
  phone?: string;
  name: string;
  password: string;
};

type LoginInput = {
  email?: string;
  phone?: string;
  password: string;
};

type TokenPair = {
  accessToken: string;
  refreshToken: string;
};

export const hashPassword = async (password: string): Promise<string> => {
  return hash(password, config.bcryptRounds);
};

export const safeUser = (user: User): AuthenticatedUser => ({
  id: user.id,
  email: user.email,
  phone: user.phone,
  name: user.name,
  role: user.role,
});

export const verifyPassword = async (
  password: string,
  hash: string
): Promise<boolean> => {
  return compare(password, hash);
};

export const generateAccessToken = (userId: string): string => {
  return sign({ userId, type: 'access' }, config.jwtAccessSecret, {
    expiresIn: `${config.accessTtlMin}m`,
  });
};

export const generateRefreshToken = (): string => {
  return crypto.randomBytes(64).toString('hex');
};

export const hashToken = (token: string): string => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

export const verifyToken = (token: string) =>
  verify(token, config.jwtAccessSecret) as { userId: string };

export const verifyAccessToken = (token: string): string => {
  try {
    const decoded = verifyToken(token);
    return decoded.userId;
  } catch {
    throw ApiError.unauthorized('Invalid or expired token');
  }
};

export const registerUser = async (
  input: RegisterInput
): Promise<{ user: AuthenticatedUser; tokens: TokenPair }> => {
  const prisma = getPrisma();

  // Check if user exists
  const existing = await prisma.user.findFirst({
    where: {
      OR: [
        input.email ? { email: input.email } : {},
        input.phone ? { phone: input.phone } : {},
      ].filter(Boolean),
    },
  });

  if (existing) {
    throw ApiError.badRequest('User already exists');
  }

  // Hash password
  const passwordHash = await hashPassword(input.password);

  // Create user
  const user = await prisma.user.create({
    data: {
      email: input.email || null,
      phone: input.phone || null,
      name: input.name,
      passwordHash,
    },
  });

  await initializeWallet(user.id);
  logger.info('Wallet initialized for new user', { userId: user.id });

  // Generate tokens
  const accessToken = generateAccessToken(user.id);
  const refreshToken = generateRefreshToken();
  const tokenHash = hashToken(refreshToken);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + config.refreshTtlDays * 24 * 60 * 60 * 1000),
    },
  });

  logger.info('User registered', { userId: user.id });

  return {
    user: safeUser(user),
    tokens: { accessToken, refreshToken },
  };
};

export const loginUser = async (
  input: LoginInput
): Promise<{ user: AuthenticatedUser; tokens: TokenPair }> => {
  const prisma = getPrisma();

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        input.email ? { email: input.email } : {},
        input.phone ? { phone: input.phone } : {},
      ].filter(Boolean),
    },
  });

  if (!user) {
    throw ApiError.unauthorized('Invalid credentials');
  }

  const isValid = await verifyPassword(input.password, user.passwordHash);
  if (!isValid) {
    throw ApiError.unauthorized('Invalid credentials');
  }

  // Generate new tokens
  const accessToken = generateAccessToken(user.id);
  const refreshToken = generateRefreshToken();
  const tokenHash = hashToken(refreshToken);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + config.refreshTtlDays * 24 * 60 * 60 * 1000),
    },
  });

  logger.info('User logged in', { userId: user.id });

  return {
    user: safeUser(user),
    tokens: { accessToken, refreshToken },
  };
};

export const refreshAccessToken = async (refreshToken: string): Promise<TokenPair> => {
  const prisma = getPrisma();
  const tokenHash = hashToken(refreshToken);

  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!storedToken || storedToken.expiresAt < new Date()) {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  // Delete old token (rotation)
  await prisma.refreshToken.delete({
    where: { id: storedToken.id },
  });

  // Generate new tokens
  const newAccessToken = generateAccessToken(storedToken.userId);
  const newRefreshToken = generateRefreshToken();
  const newTokenHash = hashToken(newRefreshToken);

  await prisma.refreshToken.create({
    data: {
      userId: storedToken.userId,
      tokenHash: newTokenHash,
      expiresAt: new Date(Date.now() + config.refreshTtlDays * 24 * 60 * 60 * 1000),
    },
  });

  logger.info('Token refreshed', { userId: storedToken.userId });

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
};

export const logoutUser = async (refreshToken: string): Promise<void> => {
  const prisma = getPrisma();
  const tokenHash = hashToken(refreshToken);

  await prisma.refreshToken.deleteMany({
    where: { tokenHash },
  });
};

export const getUserById = async (userId: string): Promise<AuthenticatedUser> => {
  const prisma = getPrisma();

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw ApiError.notFound('User not found');
  }

  return safeUser(user);
};
