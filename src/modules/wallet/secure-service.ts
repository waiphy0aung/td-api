import { getPrisma } from '../../infra/database/prisma';
import { config } from '../../config';
import { logger } from '../../infra/logger';
import {
  signTransaction,
  verifyTransactionSignature,
  hashTransaction,
  generateNonce,
  verifyHashChain,
  calculateBalanceChecksum,
  encryptData,
  decryptData,
} from './crypto';
import ApiError from '../../common/ApiError';

export type TransactionInput = {
  walletId: string;
  type:
    | 'DEPOSIT'
    | 'WITHDRAWAL'
    | 'BET_DEDUCTION'
    | 'BET_REFUND'
    | 'WINNING_CREDIT'
    | 'ADMIN_ADJUSTMENT';
  amount: number;
  bankDetails?: object;
  receiptUrl?: string;
  paymentMethod?: string;
  notes?: string;
  telegramChatId?: string;
  autoComplete?: boolean; // For internal transactions
};

export type WalletIntegrityResult = {
  valid: boolean;
  issues: string[];
};

export class SecureWalletService {
  private privateKey: string;
  private publicKey: string;
  private encryptionKey: string;
  private checksumSecret: string;

  constructor() {
    this.privateKey = config.walletSigningPrivateKey;
    this.publicKey = config.walletSigningPublicKey;
    this.encryptionKey = config.walletEncryptionKey;
    this.checksumSecret = config.walletChecksumSecret;
  }

  // Calculate balance checksum
  private getBalanceChecksum(walletId: string, balance: number): string {
    return calculateBalanceChecksum(walletId, balance, this.checksumSecret);
  }

  // Public method for external use (e.g., seed scripts)
  public calculateChecksum(walletId: string, balance: number): string {
    return this.getBalanceChecksum(walletId, balance);
  }

  // Verify complete wallet integrity
  async verifyWalletIntegrity(walletId: string): Promise<WalletIntegrityResult> {
    const prisma = getPrisma();

    try {
      const wallet = await prisma.wallet.findUnique({
        where: { id: walletId },
        include: {
          transactions: {
            where: { status: 'COMPLETED' },
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!wallet) {
        throw ApiError.notFound('Wallet not found');
      }

      const issues: string[] = [];

      // 1. Verify balance checksum
      const expectedChecksum = this.getBalanceChecksum(wallet.id, wallet.balance);
      if (wallet.balanceChecksum !== expectedChecksum) {
        issues.push('Balance checksum mismatch');
      }

      // 2. Verify transaction chain
      let previousHash = 'genesis';
      let calculatedBalance = 0;

      for (const tx of wallet.transactions) {
        // Verify hash chain
        if (tx.previousHash !== previousHash) {
          issues.push(`Chain broken at transaction ${tx.id}`);
        }

        // Verify transaction hash
        if (
          !verifyHashChain({
            walletId: tx.walletId,
            amount: tx.amount,
            balanceAfter: tx.balanceAfter,
            previousHash: tx.previousHash,
            nonce: tx.nonce,
            hash: tx.hash,
          })
        ) {
          issues.push(`Invalid hash for transaction ${tx.id}`);
        }

        // Verify signature
        const txData = {
          walletId: tx.walletId,
          type: tx.type,
          amount: tx.amount,
          balanceBefore: tx.balanceBefore,
          balanceAfter: tx.balanceAfter,
          timestamp: tx.createdAt.toISOString(),
        };

        if (!verifyTransactionSignature(txData, tx.signature, this.publicKey)) {
          issues.push(`Invalid signature for transaction ${tx.id}`);
        }

        // Calculate balance
        const isCredit = [
          'DEPOSIT',
          'WINNING_CREDIT',
          'BET_REFUND',
          'ADMIN_ADJUSTMENT',
        ].includes(tx.type);
        if (isCredit) {
          calculatedBalance += tx.amount;
        } else {
          calculatedBalance -= tx.amount;
        }

        if (tx.balanceAfter !== calculatedBalance) {
          issues.push(`Balance mismatch at transaction ${tx.id}`);
        }

        previousHash = tx.hash;
      }

      // 3. Verify final balance
      if (wallet.balance !== calculatedBalance) {
        issues.push('Final balance does not match calculated balance');
      }

      return {
        valid: issues.length === 0,
        issues,
      };
    } catch (error: any) {
      throw new ApiError(500, 'Integrity check failed', false, error.stack);
    }
  }

  // Create secure transaction
  async createTransaction(input: TransactionInput): Promise<any> {
    const prisma = getPrisma();

    try {
      return await prisma.$transaction(async (tx) => {
        // 1. Get wallet with current state
        const wallet = await tx.wallet.findUnique({
          where: { id: input.walletId },
          include: {
            transactions: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        });

        if (!wallet) {
          throw ApiError.notFound('Wallet not found');
        }

        // 2. Verify current integrity
        const checksumValid =
          this.getBalanceChecksum(wallet.id, wallet.balance) === wallet.balanceChecksum;
        if (!checksumValid) {
          throw ApiError.badRequest('Wallet integrity compromised - checksum invalid');
        }

        // 3. Calculate new balance
        const balanceBefore = wallet.balance;
        let balanceAfter: number;

        const isCredit = [
          'DEPOSIT',
          'WINNING_CREDIT',
          'BET_REFUND',
          'ADMIN_ADJUSTMENT',
        ].includes(input.type);

        if (isCredit) {
          balanceAfter = balanceBefore + input.amount;
        } else {
          if (balanceBefore < input.amount) {
            throw ApiError.badRequest('Insufficient balance');
          }
          balanceAfter = balanceBefore - input.amount;
        }

        // 4. Generate cryptographic elements
        const nonce = generateNonce();
        const previousHash = wallet.lastTransactionHash || 'genesis';
        const hash = hashTransaction(
          wallet.id,
          input.amount,
          balanceAfter,
          previousHash,
          nonce
        );

        // 5. Sign transaction
        const timestamp = new Date();
        const timestampString = timestamp.toISOString();
        const txData = {
          walletId: wallet.id,
          type: input.type,
          amount: input.amount,
          balanceBefore,
          balanceAfter,
          timestamp: timestampString,
        };
        const signature = signTransaction(txData, this.privateKey);

        // 6. Encrypt sensitive data
        const bankDetailsEncrypted = input.bankDetails
          ? encryptData(JSON.stringify(input.bankDetails), this.encryptionKey)
          : null;

        // 7. Create transaction record
        const transaction = await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: input.type,
            amount: input.amount,
            balanceBefore,
            balanceAfter,
            status: input.autoComplete ? 'COMPLETED' : 'PENDING',
            nonce,
            hash,
            previousHash,
            signature,
            bankDetailsEncrypted,
            receiptUrl: input.receiptUrl,
            paymentMethod: input.paymentMethod,
            notes: input.notes,
            telegramChatId: input.telegramChatId,
            createdAt: timestamp,
          },
        });

        // 8. Update wallet if auto-complete (internal transactions)
        if (input.autoComplete) {
          const newChecksum = this.getBalanceChecksum(wallet.id, balanceAfter);

          await tx.wallet.update({
            where: { id: wallet.id },
            data: {
              balance: balanceAfter,
              lastTransactionHash: hash,
              balanceChecksum: newChecksum,
            },
          });

          logger.info('Wallet transaction completed', {
            transactionId: transaction.id,
            walletId: wallet.id,
            type: input.type,
            amount: input.amount,
          });
        } else {
          logger.info('Wallet transaction pending approval', {
            transactionId: transaction.id,
            walletId: wallet.id,
            type: input.type,
            amount: input.amount,
          });
        }

        return transaction;
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Transaction failed';
      throw ApiError.badRequest(message);
    }
  }

  // Decrypt bank details (for admin viewing)
  decryptBankDetails(encrypted: string): object {
    try {
      const decrypted = decryptData(encrypted, this.encryptionKey);
      return JSON.parse(decrypted);
    } catch {
      return { error: 'Failed to decrypt' };
    }
  }

  // Get wallet balance
  async getBalance(userId: string): Promise<number> {
    const prisma = getPrisma();

    const wallet = await prisma.wallet.findUnique({
      where: { userId },
    });

    if (!wallet) {
      throw ApiError.notFound('Wallet not found');
    }

    // Verify integrity
    const integrityResult = await this.verifyWalletIntegrity(wallet.id);
    console.log(integrityResult);
    if (integrityResult && !integrityResult.valid) {
      logger.error('Wallet integrity compromised', {
        userId,
        issues: integrityResult.issues,
      });
      throw new ApiError(500, 'Wallet integrity compromised');
    }

    return wallet.balance;
  }
}
