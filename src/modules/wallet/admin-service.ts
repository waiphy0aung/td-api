import { getPrisma } from '../../infra/database/prisma';
import { PaginatedResult } from '../../common/types';
import { SecureWalletService } from './secure-service';
import { emitToUser } from '../../infra/realtime/socket';
import { logger } from '../../infra/logger';
import { Prisma } from '@prisma/client';
import ApiError from '../../common/ApiError';

export type PendingTransactionResponse = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string | null;
  type: string;
  amount: number;
  status: string;
  paymentMethod?: string;
  receiptUrl?: string;
  bankDetails?: object;
  notes?: string;
  createdAt: string;
  telegramChatId?: string;
};

// Get all pending transactions
export const getPendingTransactions = async (
  cursor?: string,
  limit = 50
): Promise<PaginatedResult<PendingTransactionResponse>> => {
  const prisma = getPrisma();
  const secureService = new SecureWalletService();

  const where: Prisma.WalletTransactionWhereInput = {
    status: 'PENDING',
    type: { in: ['DEPOSIT', 'WITHDRAWAL'] },
  };

  if (cursor) {
    where.id = { lt: cursor };
  }

  const transactions = await prisma.walletTransaction.findMany({
    where,
    include: {
      wallet: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: limit + 1,
  });

  const hasMore = transactions.length > limit;
  const items = hasMore ? transactions.slice(0, limit) : transactions;

  const response: PendingTransactionResponse[] = items.map((tx) => ({
    id: tx.id,
    userId: tx.wallet.user.id,
    userName: tx.wallet.user.name,
    userEmail: tx.wallet.user.email,
    type: tx.type,
    amount: tx.amount,
    status: tx.status,
    paymentMethod: tx.paymentMethod || undefined,
    receiptUrl: tx.receiptUrl || undefined,
    bankDetails: tx.bankDetailsEncrypted
      ? secureService.decryptBankDetails(tx.bankDetailsEncrypted)
      : undefined,
    notes: tx.notes || undefined,
    createdAt: tx.createdAt.toISOString(),
    telegramChatId: tx.telegramChatId || undefined,
  }));

  return {
    items: response,
    nextCursor: hasMore ? items[items.length - 1].id : null,
  };
};

// Approve transaction
export const approveTransaction = async (
  transactionId: string,
  adminId: string
): Promise<any> => {
  const prisma = getPrisma();
  const secureService = new SecureWalletService();

  try {
    return await prisma.$transaction(async (tx) => {
      const transaction = await tx.walletTransaction.findUnique({
        where: { id: transactionId },
        include: { wallet: { include: { user: true } } },
      });

      if (!transaction) {
        throw new Error('Transaction not found');
      }

      if (transaction.status !== 'PENDING') {
        throw new Error('Transaction is not pending');
      }

      // Verify wallet integrity before approval
      const integrityResult = await secureService.verifyWalletIntegrity(
        transaction.walletId
      );

      if (integrityResult && !integrityResult.valid) {
        logger.error('Cannot approve - wallet integrity compromised', {
          walletId: transaction.walletId,
          issues: integrityResult.issues,
        });
        throw new Error('Wallet integrity compromised');
      }

      // Calculate new balance checksum
      const newBalance = transaction.balanceAfter;
      const newChecksum = (secureService as any).getBalanceChecksum(
        transaction.walletId,
        newBalance
      );

      // Update wallet
      await tx.wallet.update({
        where: { id: transaction.walletId },
        data: {
          balance: newBalance,
          lastTransactionHash: transaction.hash,
          balanceChecksum: newChecksum,
        },
      });

      // Mark transaction as completed
      const updated = await tx.walletTransaction.update({
        where: { id: transactionId },
        data: {
          status: 'COMPLETED',
          reviewedBy: adminId,
          reviewedAt: new Date(),
        },
      });

      // Audit log
      await tx.auditLog.create({
        data: {
          event: 'wallet.transaction.approved',
          payload: {
            transactionId,
            walletId: transaction.walletId,
            userId: transaction.wallet.userId,
            type: transaction.type,
            amount: transaction.amount,
            adminId,
            hash: transaction.hash,
          },
        },
      });

      logger.info('Transaction approved', {
        transactionId,
        type: transaction.type,
        amount: transaction.amount,
        adminId,
      });

      // Notify user
      emitToUser(transaction.wallet.userId, {
        type: 'wallet:balance_updated' as any,
        payload: {
          balance: newBalance,
          transactionId,
          type: transaction.type,
        } as any,
      });

      return updated;
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Approval failed';
    logger.error('Failed to approve transaction', { transactionId, error: message });
    throw ApiError.badRequest(message);
  }
};

// Reject transaction
export const rejectTransaction = async (
  transactionId: string,
  adminId: string,
  reason: string
): Promise<any> => {
  const prisma = getPrisma();

  try {
    const transaction = await prisma.walletTransaction.findUnique({
      where: { id: transactionId },
      include: { wallet: { include: { user: true } } },
    });

    if (!transaction) {
      throw ApiError.notFound('Wallet not found');
    }

    if (transaction.status !== 'PENDING') {
      return ApiError.badRequest('Transaction is not pending');
    }

    const updated = await prisma.walletTransaction.update({
      where: { id: transactionId },
      data: {
        status: 'REJECTED',
        reviewedBy: adminId,
        reviewedAt: new Date(),
        rejectionReason: reason,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        event: 'wallet.transaction.rejected',
        payload: {
          transactionId,
          walletId: transaction.walletId,
          userId: transaction.wallet.userId,
          type: transaction.type,
          amount: transaction.amount,
          adminId,
          reason,
        },
      },
    });

    logger.info('Transaction rejected', {
      transactionId,
      type: transaction.type,
      amount: transaction.amount,
      adminId,
      reason,
    });

    // Notify user
    emitToUser(transaction.wallet.userId, {
      type: 'wallet:transaction_rejected' as any,
      payload: {
        transactionId,
        type: transaction.type,
        amount: transaction.amount,
        reason,
      } as any,
    });

    return updated;
  } catch (error) {
    logger.error('Failed to reject transaction', { transactionId, error });
    return ApiError.badRequest('Rejection failed');
  }
};

// Manual balance adjustment (for corrections)
export const adjustBalance = async (
  userId: string,
  amount: number,
  reason: string,
  adminId: string
): Promise<any> => {
  const prisma = getPrisma();
  const secureService = new SecureWalletService();

  const wallet = await prisma.wallet.findUnique({
    where: { userId },
  });

  if (!wallet) {
    throw ApiError.notFound('Wallet not found');
  }

  const result = await secureService.createTransaction({
    walletId: wallet.id,
    type: 'ADMIN_ADJUSTMENT',
    amount: Math.abs(amount),
    notes: `Admin adjustment: ${reason}`,
    autoComplete: true,
  });

  // Audit log
  await prisma.auditLog.create({
    data: {
      event: 'wallet.admin.adjustment',
      payload: {
        userId,
        walletId: wallet.id,
        amount,
        reason,
        adminId,
        transactionId: result.id,
      },
    },
  });

  logger.warn('Admin balance adjustment', {
    userId,
    amount,
    reason,
    adminId,
  });

  return result;
};

// Get user wallet details (admin view)
export const getUserWalletDetails = async (userId: string): Promise<any> => {
  const prisma = getPrisma();
  const secureService = new SecureWalletService();

  const wallet = await prisma.wallet.findUnique({
    where: { userId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
        },
      },
      transactions: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  });

  if (!wallet) {
    throw ApiError.notFound('Wallet not found');
  }

  // Verify integrity
  const integrityResult = await secureService.verifyWalletIntegrity(wallet.id);

  return {
    user: wallet.user,
    balance: wallet.balance,
    integrity: integrityResult ? integrityResult : { valid: false, issues: [] },
    recentTransactions: wallet.transactions.map((tx) => ({
      id: tx.id,
      type: tx.type,
      amount: tx.amount,
      status: tx.status,
      createdAt: tx.createdAt.toISOString(),
    })),
  };
};

// Get transaction statistics
export const getTransactionStats = async (): Promise<any> => {
  const prisma = getPrisma();

  const [pending, completedToday, totalVolume] = await Promise.all([
    prisma.walletTransaction.count({
      where: { status: 'PENDING' },
    }),
    prisma.walletTransaction.count({
      where: {
        status: 'COMPLETED',
        createdAt: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
        },
      },
    }),
    prisma.walletTransaction.aggregate({
      where: {
        status: 'COMPLETED',
        type: { in: ['DEPOSIT', 'WITHDRAWAL'] },
      },
      _sum: {
        amount: true,
      },
    }),
  ]);

  return {
    pendingCount: pending,
    completedToday,
    totalVolume: totalVolume._sum.amount || 0,
  };
};
