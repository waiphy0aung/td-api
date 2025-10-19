import { Response } from 'express';
import { AuthRequest } from '../../common/types';
import { registerDevice } from './service';

export const handleRegisterDevice = async (req: AuthRequest, res: Response) => {
  const device = await registerDevice({
    ...req.body,
    userId: req.user?.id,
  });

  return res.success({ device }, 'Device registered', 201);
};
