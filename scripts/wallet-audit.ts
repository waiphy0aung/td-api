import { PrismaClient } from '@prisma/client';
import { SecureWalletService } from '../src/modules/wallet/secure-service';
import { initPrisma } from '../src/infra/database/prisma';

const prisma = new PrismaClient();

const auditWallets = async () => {
  console.log('🔍 Starting Wallet Integrity Audit...\n');

  initPrisma();
  const secureService = new SecureWalletService();

  const wallets = await prisma.wallet.findMany({
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  console.log(`Found ${wallets.length} wallets to audit\n`);

  const results = {
    total: wallets.length,
    verified: 0,
    failed: [] as Array<{ walletId: string; user: string; issues: string[] }>,
  };

  for (const wallet of wallets) {
    process.stdout.write(`Checking wallet ${wallet.user.name}... `);

    const integrityResult = await secureService.verifyWalletIntegrity(wallet.id);

    if (integrityResult && integrityResult.valid) {
      console.log('✅ Valid');
      results.verified++;
    } else {
      console.log('❌ FAILED');
      const issues = integrityResult ? integrityResult.issues : ['Unknown error'];
      results.failed.push({
        walletId: wallet.id,
        user: wallet.user.name,
        issues,
      });
    }
  }

  console.log('\n========================================');
  console.log('AUDIT RESULTS');
  console.log('========================================\n');
  console.log(`Total Wallets: ${results.total}`);
  console.log(`✅ Verified: ${results.verified}`);
  console.log(`❌ Failed: ${results.failed.length}\n`);

  if (results.failed.length > 0) {
    console.log('FAILED WALLETS:');
    console.log('========================================\n');
    
    for (const failure of results.failed) {
      console.log(`Wallet ID: ${failure.walletId}`);
      console.log(`User: ${failure.user}`);
      console.log(`Issues:`);
      failure.issues.forEach(issue => console.log(`  - ${issue}`));
      console.log('');
    }

    console.log('⚠️  ACTION REQUIRED:');
    console.log('- Investigate failed wallets immediately');
    console.log('- Check audit logs for suspicious activity');
    console.log('- Consider freezing affected wallets');
    console.log('- Contact security team');
  } else {
    console.log('🎉 All wallets passed integrity check!');
  }

  await prisma.$disconnect();
};

auditWallets().catch((error) => {
  console.error('❌ Audit failed:', error);
  process.exit(1);
});
