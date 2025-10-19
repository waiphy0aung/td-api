import { getPrisma } from '../../infra/database/prisma';
import { PaginatedResult } from '../../common/types';
import { SecureWalletService } from './secure-service';
import { Prisma, Wallet } from '@prisma/client';
import { emitToAdmin, emitToUser } from '../../infra/realtime/socket';
import ApiError from '../../common/ApiError';

export type DepositRequestInput = {
  userId: string;
  amount: number;
  paymentMethod: string;
  bankDetails: {
    bankName?: string;
    accountNumber?: string;
    accountName?: string;
    transactionRef?: string;
  };
  receiptUrl?: string;
  notes?: string;
  telegramChatId?: string;
};

export type WithdrawalRequestInput = {
  userId: string;
  amount: number;
  paymentMethod: string;
  bankDetails: {
    bankName: string;
    accountNumber: string;
    accountName: string;
  };
  notes?: string;
  telegramChatId?: string;
};

export type TransactionResponse = {
  id: string;
  type: string;
  amount: number;
  status: string;
  balanceBefore: number;
  balanceAfter: number;
  createdAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
  paymentMethod?: string;
};

// Initialize wallet for new user
export const initializeWallet = async (userId: string): Promise<Wallet> => {
  const prisma = getPrisma();
  const secureService = new SecureWalletService();

  try {
    const existingWallet = await prisma.wallet.findUnique({
      where: { userId },
    });

    if (existingWallet) {
      return existingWallet;
    }

    const tempWallet = await prisma.wallet.create({
      data: {
        userId,
        balance: 0,
        balanceChecksum: 'temp',
        lastTransactionHash: null,
      },
    });

    const properChecksum = (secureService as any).getBalanceChecksum(tempWallet.id, 0);

    const wallet = await prisma.wallet.update({
      where: { id: tempWallet.id },
      data: {
        balanceChecksum: properChecksum,
      },
    });

    return wallet;
  } catch {
    throw ApiError.badRequest('Failed to initialize wallet');
  }
};

// Request deposit
export const requestDeposit = async (
  input: DepositRequestInput
): Promise<TransactionResponse> => {
  const prisma = getPrisma();
  const secureService = new SecureWalletService();

  // Get or create wallet
  let wallet = await prisma.wallet.findUnique({
    where: { userId: input.userId },
  });

  if (!wallet) {
    wallet = await initializeWallet(input.userId);
  }

  // Create pending deposit transaction
  const transaction = await secureService.createTransaction({
    walletId: wallet.id,
    type: 'DEPOSIT',
    amount: input.amount,
    bankDetails: input.bankDetails,
    receiptUrl: input.receiptUrl,
    paymentMethod: input.paymentMethod,
    notes: input.notes,
    telegramChatId: input.telegramChatId,
    autoComplete: false, // Needs admin approval
  });

  // Notify admins of a new pending deposit
  emitToAdmin({
    type: 'wallet:pending_created',
    payload: {
      id: transaction.id,
      userId: input.userId,
      type: 'DEPOSIT',
      amount: input.amount,
      paymentMethod: input.paymentMethod as any,
      createdAt: transaction.createdAt.toISOString(),
    },
  } as any);

  return {
    id: transaction.id,
    type: transaction.type,
    amount: transaction.amount,
    status: transaction.status,
    balanceBefore: transaction.balanceBefore,
    balanceAfter: transaction.balanceAfter,
    createdAt: transaction.createdAt.toISOString(),
    paymentMethod: transaction.paymentMethod,
  };
};

// Request withdrawal
export const requestWithdrawal = async (
  input: WithdrawalRequestInput
): Promise<TransactionResponse> => {
  const prisma = getPrisma();
  const secureService = new SecureWalletService();

  const wallet = await prisma.wallet.findUnique({
    where: { userId: input.userId },
  });

  if (!wallet) {
    throw ApiError.notFound('Wallet not found');
  }

  // Check sufficient balance
  if (wallet.balance < input.amount) {
    throw ApiError.badRequest('Insufficient balance');
  }

  // Create pending withdrawal transaction
  const transaction = await secureService.createTransaction({
    walletId: wallet.id,
    type: 'WITHDRAWAL',
    amount: input.amount,
    bankDetails: input.bankDetails,
    paymentMethod: input.paymentMethod,
    notes: input.notes,
    telegramChatId: input.telegramChatId,
    autoComplete: false, // Needs admin approval
  });

  // Notify admins of a new pending withdrawal
  emitToAdmin({
    type: 'wallet:pending_created',
    payload: {
      id: transaction.id,
      userId: input.userId,
      type: 'WITHDRAWAL',
      amount: input.amount,
      paymentMethod: input.paymentMethod as any,
      createdAt: transaction.createdAt.toISOString(),
    },
  } as any);

  return {
    id: transaction.id,
    type: transaction.type,
    amount: transaction.amount,
    status: transaction.status,
    balanceBefore: transaction.balanceBefore,
    balanceAfter: transaction.balanceAfter,
    createdAt: transaction.createdAt.toISOString(),
    paymentMethod: transaction.paymentMethod,
  };
};

// Get user balance
export const getUserBalance = async (userId: string): Promise<number> => {
  const secureService = new SecureWalletService();
  return await secureService.getBalance(userId);
};

// List user transactions
export const listUserTransactions = async (
  userId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<TransactionResponse>> => {
  const prisma = getPrisma();

  const wallet = await prisma.wallet.findUnique({
    where: { userId },
  });

  if (!wallet) {
    return { items: [], nextCursor: null };
  }

  const where: Prisma.WalletTransactionWhereInput = { walletId: wallet.id };
  if (cursor) {
    where.id = { lt: cursor };
  }

  const transactions = await prisma.walletTransaction.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit + 1,
  });

  const hasMore = transactions.length > limit;
  const items = hasMore ? transactions.slice(0, limit) : transactions;

  const response: TransactionResponse[] = items.map((tx) => ({
    id: tx.id,
    type: tx.type,
    amount: tx.amount,
    status: tx.status,
    balanceBefore: tx.balanceBefore,
    balanceAfter: tx.balanceAfter,
    createdAt: tx.createdAt.toISOString(),
    reviewedAt: tx.reviewedAt?.toISOString(),
    rejectionReason: tx.rejectionReason || undefined,
    paymentMethod: tx.paymentMethod || undefined,
  }));

  return {
    items: response,
    nextCursor: hasMore ? items[items.length - 1].id : null,
  };
};

// Get transaction details
export const getTransactionDetails = async (
  userId: string,
  transactionId: string
): Promise<any> => {
  const prisma = getPrisma();

  const wallet = await prisma.wallet.findUnique({
    where: { userId },
  });

  if (!wallet) {
    throw ApiError.notFound('Wallet not found');
  }

  const transaction = await prisma.walletTransaction.findFirst({
    where: {
      id: transactionId,
      walletId: wallet.id,
    },
    include: {
      reviewer: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!transaction) {
    throw ApiError.notFound('Transaction not found');
  }

  return {
    id: transaction.id,
    type: transaction.type,
    amount: transaction.amount,
    status: transaction.status,
    balanceBefore: transaction.balanceBefore,
    balanceAfter: transaction.balanceAfter,
    paymentMethod: transaction.paymentMethod,
    notes: transaction.notes,
    createdAt: transaction.createdAt.toISOString(),
    reviewedBy: transaction.reviewer?.name,
    reviewedAt: transaction.reviewedAt?.toISOString(),
    rejectionReason: transaction.rejectionReason,
  };
};

// Cancel pending transaction
export const cancelTransaction = async (
  userId: string,
  transactionId: string
): Promise<void> => {
  const prisma = getPrisma();

  const wallet = await prisma.wallet.findUnique({
    where: { userId },
  });

  if (!wallet) {
    throw ApiError.notFound('Wallet not found');
  }

  const transaction = await prisma.walletTransaction.findFirst({
    where: {
      id: transactionId,
      walletId: wallet.id,
      status: 'PENDING',
    },
  });

  if (!transaction) {
    throw ApiError.notFound('Transaction not found or cannot be cancelled');
  }

  await prisma.walletTransaction.update({
    where: { id: transactionId },
    data: { status: 'CANCELLED' },
  });
};

// Deduct from wallet for bet (internal use)
export const deductForBet = async (
  userId: string,
  amount: number,
  betBatchId: string
): Promise<string> => {
  const prisma = getPrisma();
  const secureService = new SecureWalletService();

  const wallet = await prisma.wallet.findUnique({
    where: { userId },
  });

  if (!wallet) {
    throw ApiError.notFound('Wallet not found');
  }

  if (wallet.balance < amount) {
    throw ApiError.badRequest('Insufficient balance');
  }

  const result = await secureService.createTransaction({
    walletId: wallet.id,
    type: 'BET_DEDUCTION',
    amount,
    notes: `Bet placement: ${betBatchId}`,
    autoComplete: true, // Auto-complete internal transactions
  });

  // Link transaction to bet batch
  await prisma.betBatch.update({
    where: { id: betBatchId },
    data: { walletTransactionId: result.id },
  });

  return result.id;
};

// Refund bet to wallet
export const refundBet = async (
  userId: string,
  amount: number,
  betBatchId: string
): Promise<void> => {
  const prisma = getPrisma();
  const secureService = new SecureWalletService();

  const wallet = await prisma.wallet.findUnique({
    where: { userId },
  });

  if (!wallet) {
    throw ApiError.notFound('Wallet not found');
  }

  await secureService.createTransaction({
    walletId: wallet.id,
    type: 'BET_REFUND',
    amount,
    notes: `Bet refund: ${betBatchId}`,
    autoComplete: true,
  });
};

// Credit winnings to wallet
export const creditWinnings = async (
  userId: string,
  amount: number,
  betBatchId: string
): Promise<void> => {
  const prisma = getPrisma();
  const secureService = new SecureWalletService();

  const wallet = await prisma.wallet.findUnique({
    where: { userId },
  });

  if (!wallet) {
    throw ApiError.notFound('Wallet not found');
  }

  await secureService.createTransaction({
    walletId: wallet.id,
    type: 'WINNING_CREDIT',
    amount,
    notes: `Winning payout: ${betBatchId}`,
    autoComplete: true,
  });

  // Notify user
  emitToUser(userId, {
    type: 'wallet:balance_updated' as any,
    payload: { balance: wallet.balance + amount, reason: 'winning' } as any,
  });
};
