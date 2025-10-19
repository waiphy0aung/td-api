import { getPrisma } from '../../infra/database/prisma';
import { PaginatedResult } from '../../common/types';
import { normalize2D } from '../../common/validation';
import { emitToUser } from '../../infra/realtime/socket';
import { logger } from '../../infra/logger';
import { Prisma } from '@prisma/client';
import { BET_LIMITS } from '../../config';
import ApiError from '../../common/ApiError';
import { deductForBet } from '../wallet/service';

type BetInput = { number: string; amount: number };

type BetPatternItem =
  | BetInput // legacy single
  | { type: 'SINGLE' | 'BOX'; value: string; amount: number }
  | { type: 'EVEN' | 'ODD' | 'UP' | 'DOWN' | 'DOUBLE'; amount: number }
  | { type: 'HEAD' | 'TAIL'; value: string | number; amount: number };

type CreateBetInput = {
  bets: BetPatternItem[];
  session: 'MORNING' | 'AFTERNOON';
  userId: string;
};

type BetItemResponse = {
  number: string;
  amount: number;
};

type BetBatchResponse = {
  id: string;
  createdAt: string;
  session: string;
  status: string;
  bets: BetItemResponse[];
  total: number;
};

type CreateBetResult = {
  id: string;
  status: 'ACCEPTED' | 'REJECTED';
  accepted: BetItemResponse[];
  rejected: BetItemResponse[];
  total: number;
};

const mergeDuplicates = (bets: BetInput[]): BetInput[] => {
  const merged = new Map<string, number>();

  for (const bet of bets) {
    const normalized = normalize2D(bet.number);
    const current = merged.get(normalized) || 0;
    merged.set(normalized, current + bet.amount);
  }

  return Array.from(merged.entries()).map(([number, amount]) => ({
    number,
    amount,
  }));
};

const generateRange = (start: number, end: number): string[] => {
  const out: string[] = [];
  for (let i = start; i <= end; i++) out.push(normalize2D(i));
  return out;
};

const expandBetItem = (item: BetPatternItem): BetInput[] => {
  // legacy
  if ('number' in item) {
    return [{ number: normalize2D(item.number), amount: item.amount }];
  }

  const amount = item.amount;
  const toBetInputs = (nums: string[]): BetInput[] =>
    Array.from(new Set(nums)).map((n) => ({ number: n, amount }));

  switch (item.type) {
    case 'SINGLE': {
      return toBetInputs([normalize2D((item as any).value)]);
    }
    case 'BOX': {
      const val = String((item as any).value).padStart(2, '0');
      const a = val[0];
      const b = val[1];
      const nums = a === b ? [val] : [val, `${b}${a}`];
      return toBetInputs(nums.map(normalize2D));
    }
    case 'EVEN': {
      const nums: string[] = [];
      for (let t = 0; t <= 9; t++) {
        for (const u of [0, 2, 4, 6, 8]) nums.push(`${t}${u}`);
      }
      return toBetInputs(nums.map(normalize2D));
    }
    case 'ODD': {
      const nums: string[] = [];
      for (let t = 0; t <= 9; t++) {
        for (const u of [1, 3, 5, 7, 9]) nums.push(`${t}${u}`);
      }
      return toBetInputs(nums.map(normalize2D));
    }
    case 'UP': {
      return toBetInputs(generateRange(50, 99));
    }
    case 'DOWN': {
      return toBetInputs(generateRange(0, 49));
    }
    case 'HEAD': {
      const h = Number((item as any).value);
      const nums: string[] = [];
      for (let u = 0; u <= 9; u++) nums.push(`${h}${u}`);
      return toBetInputs(nums.map(normalize2D));
    }
    case 'TAIL': {
      const u = Number((item as any).value);
      const nums: string[] = [];
      for (let t = 0; t <= 9; t++) nums.push(`${t}${u}`);
      return toBetInputs(nums.map(normalize2D));
    }
    case 'DOUBLE': {
      const nums = ['00', '11', '22', '33', '44', '55', '66', '77', '88', '99'];
      return toBetInputs(nums);
    }
    default:
      return [];
  }
};

export const createBet = async (input: CreateBetInput): Promise<CreateBetResult> => {
  const prisma = getPrisma();

  // Expand patterns to atomic 2D bets
  const expanded: BetInput[] = input.bets.flatMap(expandBetItem);

  // Enforce item limit after expansion
  const uniqueCount = new Set(expanded.map((b) => b.number)).size;
  if (uniqueCount > BET_LIMITS.MAX_ITEMS_PER_BATCH) {
    throw ApiError.badRequest(
      `Too many bet items after expansion (max ${BET_LIMITS.MAX_ITEMS_PER_BATCH})`
    );
  }

  // Merge duplicates
  const mergedBets = mergeDuplicates(expanded);

  // Calculate total
  const total = mergedBets.reduce((sum, bet) => sum + bet.amount, 0);

  // Use transaction to ensure atomicity
  const result = await prisma.$transaction(async (tx) => {
    // Create batch first
    const batch = await tx.betBatch.create({
      data: {
        userId: input.userId,
        session: input.session,
        status: 'ACCEPTED',
        total,
        items: {
          create: mergedBets.map((bet) => ({
            number: bet.number,
            amount: bet.amount,
          })),
        },
      },
      include: {
        items: true,
      },
    });

    // Deduct from wallet
    const walletResult = await deductForBet(input.userId, total, batch.id);

    // Update batch with wallet transaction ID
    await tx.betBatch.update({
      where: { id: batch.id },
      data: { walletTransactionId: walletResult },
    });

    return batch;
  });

  // Audit log
  await prisma.auditLog.create({
    data: {
      event: 'bet.created',
      payload: {
        batchId: result.id,
        userId: input.userId,
        session: input.session,
        total,
        itemCount: mergedBets.length,
      },
    },
  });

  // Emit realtime event
  emitToUser(input.userId, {
    type: 'bet:accepted',
    payload: {
      batchId: result.id,
      userId: input.userId,
      session: input.session,
      total,
      itemCount: mergedBets.length,
    },
  });

  logger.info('Bet created', {
    batchId: result.id,
    userId: input.userId,
    itemCount: mergedBets.length,
    total,
  });

  return {
    id: result.id,
    status: 'ACCEPTED',
    accepted: mergedBets,
    rejected: [],
    total,
  };
};

export const listUserBets = async (
  userId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<BetBatchResponse>> => {
  const prisma = getPrisma();

  const where: Prisma.BetBatchWhereInput = { userId };
  if (cursor) {
    where.id = { lt: cursor };
  }

  const batches = await prisma.betBatch.findMany({
    where,
    include: {
      items: true,
    },
    orderBy: { createdAt: 'desc' },
    take: limit + 1, // Fetch one extra to determine if there's more
  });

  const hasMore = batches.length > limit;
  const items = hasMore ? batches.slice(0, limit) : batches;

  const response: BetBatchResponse[] = items.map((batch) => ({
    id: batch.id,
    createdAt: batch.createdAt.toISOString(),
    session: batch.session,
    status: batch.status,
    bets: batch.items.map((item) => ({
      number: item.number,
      amount: item.amount,
    })),
    total: batch.total,
  }));

  return {
    items: response,
    nextCursor: hasMore ? items[items.length - 1].id : null,
  };
};

export const getBetById = async (
  userId: string,
  batchId: string
): Promise<BetBatchResponse> => {
  const prisma = getPrisma();

  const batch = await prisma.betBatch.findFirst({
    where: {
      id: batchId,
      userId,
    },
    include: {
      items: true,
    },
  });

  if (!batch) {
    throw ApiError.notFound('Bet not found');
  }

  return {
    id: batch.id,
    createdAt: batch.createdAt.toISOString(),
    session: batch.session,
    status: batch.status,
    bets: batch.items.map((item) => ({
      number: item.number,
      amount: item.amount,
    })),
    total: batch.total,
  };
};
