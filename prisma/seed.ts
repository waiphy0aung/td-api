import { PrismaClient } from '@prisma/client';
import { hash } from 'bcrypt';
import { subDays } from 'date-fns';
import { formatInTimeZone, toZonedTime } from 'date-fns-tz';

const prisma = new PrismaClient();

// Helper to create wallet with initial balance
async function createWalletWithBalance(
  userId: string,
  initialBalance: number,
  reviewedBy?: string
) {
  const { config } = await import('../src/config');
  const {
    signTransaction,
    hashTransaction,
    generateNonce,
    calculateBalanceChecksum,
  } = await import('../src/modules/wallet/crypto');

  // Create wallet with temporary checksum
  const tempWallet = await prisma.wallet.create({
    data: {
      userId,
      balance: 0,
      balanceChecksum: 'temp', // Temporary placeholder
      lastTransactionHash: null,
    },
  });

  // Calculate proper checksum with wallet.id (not userId)
  const initialChecksum = calculateBalanceChecksum(
    tempWallet.id,
    0,
    config.walletChecksumSecret
  );

  // Update with correct checksum
  const wallet = await prisma.wallet.update({
    where: { id: tempWallet.id },
    data: {
      balanceChecksum: initialChecksum,
    },
  });

  // If initial balance is 0, we're done
  if (initialBalance === 0) {
    return wallet;
  }

  // Create initial transaction with proper crypto
  const nonce = generateNonce();
  const previousHash = 'genesis';
  const createdAt = new Date();
  const timestamp = createdAt.toISOString();

  const txData = {
    walletId: wallet.id,
    type: 'ADMIN_ADJUSTMENT',
    amount: initialBalance,
    balanceBefore: 0,
    balanceAfter: initialBalance,
    timestamp,
  };

  const hash = hashTransaction(
    wallet.id,
    initialBalance,
    initialBalance,
    previousHash,
    nonce
  );

  const signature = signTransaction(txData, config.walletSigningPrivateKey);

  // Create transaction
  await prisma.walletTransaction.create({
    data: {
      walletId: wallet.id,
      type: 'ADMIN_ADJUSTMENT',
      amount: initialBalance,
      balanceBefore: 0,
      balanceAfter: initialBalance,
      status: 'COMPLETED',
      nonce,
      hash,
      previousHash,
      signature,
      notes: 'Initial seed balance',
      reviewedBy,
      reviewedAt: reviewedBy ? createdAt : null,
      createdAt,
    },
  });

  // Update wallet with final balance
  const finalChecksum = calculateBalanceChecksum(
    wallet.id,
    initialBalance,
    config.walletChecksumSecret
  );

  await prisma.wallet.update({
    where: { id: wallet.id },
    data: {
      balance: initialBalance,
      balanceChecksum: finalChecksum,
      lastTransactionHash: hash,
    },
  });

  return wallet;
}

const seed = async () => {
  console.log('🌱 Seeding database...');

  // Create admin user
  const adminPassword = await hash('Admin123!', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@lottery.mm' },
    update: {},
    create: {
      email: 'admin@lottery.mm',
      name: 'Admin User',
      passwordHash: adminPassword,
      role: 'ADMIN',
    },
  });
  console.log('✅ Admin user created:', admin.email);

  // Create wallet for admin (0 balance)
  await createWalletWithBalance(admin.id, 0);
  console.log('✅ Admin wallet created');

  // Create demo user
  const userPassword = await hash('User123!', 12);
  const user = await prisma.user.upsert({
    where: { email: 'user@lottery.mm' },
    update: {},
    create: {
      email: 'user@lottery.mm',
      name: 'Demo User',
      passwordHash: userPassword,
      role: 'USER',
    },
  });
  console.log('✅ Demo user created:', user.email);

  // Create wallet for demo user with initial balance (100,000)
  await createWalletWithBalance(user.id, 100000, admin.id);
  console.log('✅ Demo user wallet created with balance: 100,000');

  // Create historical draws (last 30 days)
  const now = toZonedTime(new Date(), 'Asia/Yangon');
  const draws: any[] = [];

  for (let i = 0; i < 30; i++) {
    const date = subDays(now, i);
    const dateStr = formatInTimeZone(date, 'Asia/Yangon', 'yyyy-MM-dd');

    // Morning draw
    draws.push({
      date: new Date(dateStr),
      session: 'MORNING' as const,
      twoD: String(Math.floor(Math.random() * 100)).padStart(2, '0'),
      threeD: String(Math.floor(Math.random() * 1000)).padStart(3, '0'),
      source: 'Seed Data',
      publishedAt: new Date(date.getTime() + 12 * 60 * 60 * 1000),
    });

    // Afternoon draw
    draws.push({
      date: new Date(dateStr),
      session: 'AFTERNOON' as const,
      twoD: String(Math.floor(Math.random() * 100)).padStart(2, '0'),
      threeD: String(Math.floor(Math.random() * 1000)).padStart(3, '0'),
      source: 'Seed Data',
      publishedAt: new Date(date.getTime() + 16 * 60 * 60 * 1000),
    });
  }

  for (const draw of draws) {
    await prisma.draw.upsert({
      where: {
        date_session: {
          date: draw.date,
          session: draw.session,
        },
      },
      update: {},
      create: draw,
    });
  }
  console.log('✅ Created', draws.length, 'historical draws');

  console.log('🎉 Seeding completed!');
  console.log('\n📝 Test Accounts:');
  console.log('Admin: admin@lottery.mm / Admin123!');
  console.log('User: user@lottery.mm / User123! (Balance: 100,000)');
};

seed()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
