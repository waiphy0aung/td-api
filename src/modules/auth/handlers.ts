import { Response } from 'express';
import { AuthRequest } from '../../common/types';
import { registerUser, loginUser, refreshAccessToken, logoutUser } from './service';
import { config } from '../../config';

export const handleRegister = async (req: AuthRequest, res: Response) => {
  const { user, tokens } = await registerUser(req.body);

  // Set refresh token as HTTP-only cookie
  res.cookie('refreshToken', tokens.refreshToken, {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'strict',
    maxAge: config.refreshTtlDays * 24 * 60 * 60 * 1000,
  });

  return res.success(
    {
      user,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    },
    'Created User',
    201
  );
};

export const handleLogin = async (req: AuthRequest, res: Response) => {
  const { user, tokens } = await loginUser(req.body);

  res.cookie('refreshToken', tokens.refreshToken, {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'strict',
    maxAge: config.refreshTtlDays * 24 * 60 * 60 * 1000,
  });

  return res.success(
    {
      user,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    },
    'User logined'
  );
};

export const handleRefresh = async (req: AuthRequest, res: Response) => {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) {
    throw { code: 'UNAUTHORIZED', message: 'No refresh token', statusCode: 401 };
  }

  const { accessToken, refreshToken: newRefreshToken } =
    await refreshAccessToken(refreshToken);

  res.cookie('refreshToken', newRefreshToken, {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'strict',
    maxAge: config.refreshTtlDays * 24 * 60 * 60 * 1000,
  });

  return res.success({ accessToken, refreshToken: newRefreshToken }, 'Refreshed token');
};

export const handleLogout = async (req: AuthRequest, res: Response) => {
  const refreshToken = req.cookies.refreshToken;

  if (refreshToken) {
    await logoutUser(refreshToken);
  }

  res.clearCookie('refreshToken');
  return res.success(null, 'User logouted');
};
