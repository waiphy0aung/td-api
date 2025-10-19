import { Response } from 'express';
import { AuthRequest } from '../../common/types';
import { getTodayDraws, getDrawHistory, correctDraw } from './service';
import { delByPrefix } from '../../infra/cache/cache';

export const handleGetToday = async (_req: AuthRequest, res: Response) => {
  const draws = await getTodayDraws();
  return res.success(draws, 'Draws retrieved');
};

export const handleGetHistory = async (req: AuthRequest, res: Response) => {
  const { before, limit } = req.query;
  const draws = await getDrawHistory(before as string, parseInt(limit as string) || 0);
  await delByPrefix('draw:*');
  return res.success(draws, 'Draw History retrieved');
};

export const handleCorrectDraw = async (req: AuthRequest, res: Response) => {
  const draw = await correctDraw(req.body.date, req.body.session, {
    twoD: req.body.twoD,
    threeD: req.body.threeD,
    note: req.body.note,
  });

  await delByPrefix('draw:*');
  return res.success({ draw }, 'Draw corrected');
};
