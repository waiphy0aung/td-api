import { Response } from 'express';
import { AuthRequest } from '../../common/types';
import { updateUserProfile } from './service';
import { delByPrefix } from '../../infra/cache/cache';

export const handleGetMe = async (req: AuthRequest, res: Response) => {
  return res.success({ user: req.user }, 'User profile');
};

export const handleUpdateMe = async (req: AuthRequest, res: Response) => {
  const user = await updateUserProfile(req.user!.id, req.body);

  await delByPrefix(`users:me:u:${req.user?.id}:`);
  return res.success({ user }, 'Profile updated');
};
