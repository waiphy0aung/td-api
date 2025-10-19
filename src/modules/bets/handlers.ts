import { Response } from 'express';
import { AuthRequest } from '../../common/types';
import { createBet, listUserBets, getBetById } from './service';

export const handleCreateBet = async (req: AuthRequest, res: Response) => {
  const bet = await createBet({
    ...req.body,
    userId: req.user!.id,
  });

  return res.success({ bet }, 'Created bet', 201);
};

export const handleListBets = async (req: AuthRequest, res: Response) => {
  const { cursor, limit } = req.query;
  const result = await listUserBets(
    req.user!.id,
    cursor as string,
    parseInt(limit as string) || 20
  );

  return res.success(result, 'Bets retrieved');
};

export const handleGetBet = async (req: AuthRequest, res: Response) => {
  const bet = await getBetById(req.user!.id, req.params.id);

  return res.success({ bet }, 'Bet retrieved');
};
