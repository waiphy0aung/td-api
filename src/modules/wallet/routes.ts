import { Router } from 'express';
import { asyncHandler } from '../../common/middleware';
import { auth } from '../auth/middleware';
import {
  handleGetBalance,
  handleRequestDeposit,
  handleRequestWithdrawal,
  handleListTransactions,
  handleGetTransaction,
  handleCancelTransaction,
  handleGetPendingTransactions,
  handleApproveTransaction,
  handleRejectTransaction,
  handleAdjustBalance,
  handleGetUserWallet,
  handleGetStats,
} from './handlers';
import { validate } from '../../common/validation';
import {
  adjustBalanceSchema,
  depositRequestSchema,
  rejectTransactionSchema,
  transactionListSchema,
  withdrawalRequestSchema,
} from './schemas';

// User wallet routes
export const createWalletRoutes = (): Router => {
  const router = Router();

  router.use(auth());

  // Get balance
  router.get('/balance', asyncHandler(handleGetBalance));

  // Request deposit
  router.post(
    '/deposit/request',
    validate(depositRequestSchema),
    asyncHandler(handleRequestDeposit)
  );

  // Request withdrawal
  router.post(
    '/withdrawal/request',
    validate(withdrawalRequestSchema),
    asyncHandler(handleRequestWithdrawal)
  );

  // List transactions
  router.get(
    '/transactions',
    validate(transactionListSchema),
    asyncHandler(handleListTransactions)
  );

  // Get transaction details
  router.get('/transactions/:id', asyncHandler(handleGetTransaction));

  // Cancel pending transaction
  router.post('/transactions/:id/cancel', asyncHandler(handleCancelTransaction));

  return router;
};

// Admin wallet routes
export const createAdminWalletRoutes = (): Router => {
  const router = Router();

  router.use(auth(['ADMIN']));

  // Get statistics
  router.get('/stats', asyncHandler(handleGetStats));

  // Get pending transactions
  router.get(
    '/pending',
    validate(transactionListSchema),
    asyncHandler(handleGetPendingTransactions)
  );

  // Approve transaction
  router.post('/transactions/:id/approve', asyncHandler(handleApproveTransaction));

  // Reject transaction
  router.post(
    '/transactions/:id/reject',
    validate(rejectTransactionSchema),
    asyncHandler(handleRejectTransaction)
  );

  // Manual balance adjustment
  router.post(
    '/adjust',
    validate(adjustBalanceSchema),
    asyncHandler(handleAdjustBalance)
  );

  // Get user wallet details
  router.get('/users/:userId', asyncHandler(handleGetUserWallet));

  return router;
};
