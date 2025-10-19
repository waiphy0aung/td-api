import { Response } from 'express';
import { AuthRequest } from '../../common/types';
import {
  requestDeposit,
  requestWithdrawal,
  getUserBalance,
  listUserTransactions,
  getTransactionDetails,
  cancelTransaction,
} from './service';
import {
  getPendingTransactions,
  approveTransaction,
  rejectTransaction,
  adjustBalance,
  getUserWalletDetails,
  getTransactionStats,
} from './admin-service';

// User Handlers

export const handleGetBalance = async (req: AuthRequest, res: Response) => {
  const balance = await getUserBalance(req.user!.id);

  return res.success({ balance }, 'Balance retrieved');
};

export const handleRequestDeposit = async (req: AuthRequest, res: Response) => {
  const deposit = await requestDeposit({
    ...req.body,
    userId: req.user!.id,
  });

  return res.success({ deposit }, 'Deposit requested');
};

export const handleRequestWithdrawal = async (req: AuthRequest, res: Response) => {
  const withdraw = await requestWithdrawal({
    ...req.body,
    userId: req.user!.id,
  });

  return res.success({ withdraw }, 'Withdraw requested');
};

export const handleListTransactions = async (req: AuthRequest, res: Response) => {
  const { cursor, limit } = req.query;
  const result = await listUserTransactions(
    req.user!.id,
    cursor as string,
    parseInt(limit as string) || 0
  );

  return res.success(result, 'Transactions retrieved');
};

export const handleGetTransaction = async (req: AuthRequest, res: Response) => {
  const transaction = await getTransactionDetails(req.user!.id, req.params.id);

  return res.success({ transaction }, 'Transaction retrieved');
};

export const handleCancelTransaction = async (req: AuthRequest, res: Response) => {
  await cancelTransaction(req.user!.id, req.params.id);

  return res.success(null, 'Transaction cancelled');
};

// Admin Handlers
export const handleGetPendingTransactions = async (req: AuthRequest, res: Response) => {
  const { cursor, limit } = req.query;
  const result = await getPendingTransactions(
    cursor as string,
    parseInt(limit as string) || 0
  );

  return res.success(result, 'Pending transactions retrieved');
};

export const handleApproveTransaction = async (req: AuthRequest, res: Response) => {
  const result = await approveTransaction(req.params.id, req.user!.id);

  return res.success(result, 'Transaction approved');
};

export const handleRejectTransaction = async (req: AuthRequest, res: Response) => {
  const result = await rejectTransaction(req.params.id, req.user!.id, req.body.reason);

  return res.success(result, 'Transaction rejected');
};

export const handleAdjustBalance = async (req: AuthRequest, res: Response) => {
  const result = await adjustBalance(
    req.body.userId,
    req.body.amount,
    req.body.reason,
    req.user!.id
  );

  return res.success(result, 'Balance adjusted');
};

export const handleGetUserWallet = async (req: AuthRequest, res: Response) => {
  const wallet = await getUserWalletDetails(req.params.userId);

  return res.success({ wallet }, 'Wallet retrieved');
};

export const handleGetStats = async (_req: AuthRequest, res: Response) => {
  const stats = await getTransactionStats();
  return res.success(stats, 'Transaction stats retrieved');
};
