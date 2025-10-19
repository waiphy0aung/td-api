import { PrismaClient } from '@prisma/client';
import { logger } from '../logger';

let prisma: PrismaClient;

export const initPrisma = (): PrismaClient => {
  if (!prisma) {
    prisma = new PrismaClient({
      log: [
        { level: 'warn', emit: 'event' },
        { level: 'error', emit: 'event' },
      ],
    });

    prisma.$on('warn', (e) => {
      logger.warn('Prisma warning', e);
    });

    prisma.$on('error', (e) => {
      logger.error('Prisma error', e);
    });
  }

  return prisma;
};

export const getPrisma = (): PrismaClient => {
  if (!prisma) {
    throw new Error('Prisma not initialized. Call initPrisma() first.');
  }
  return prisma;
};

export const disconnectPrisma = async (): Promise<void> => {
  if (prisma) {
    await prisma.$disconnect();
  }
};
