import { generateKeyPair } from '../src/modules/wallet/crypto';
import crypto from 'crypto';

console.log('🔐 Generating Wallet Cryptographic Keys...\n');

// Generate RSA key pair for transaction signing
const { publicKey, privateKey } = generateKeyPair();

// Generate encryption key (256-bit)
const encryptionKey = crypto.randomBytes(32).toString('hex');

// Generate checksum secret
const checksumSecret = crypto.randomBytes(32).toString('hex');

console.log('========================================');
console.log('WALLET SIGNING KEYS (RSA-2048)');
console.log('========================================\n');

console.log('PUBLIC KEY:');
console.log(publicKey);
console.log('\nPRIVATE KEY:');
console.log(privateKey);

console.log('\n========================================');
console.log('WALLET ENCRYPTION KEY (AES-256)');
console.log('========================================\n');
console.log(encryptionKey);

console.log('\n========================================');
console.log('WALLET CHECKSUM SECRET');
console.log('========================================\n');
console.log(checksumSecret);

console.log('\n========================================');
console.log('ADD TO .env FILE:');
console.log('========================================\n');

// Format for .env file (escape newlines)
const privateKeyFormatted = privateKey.replace(/\n/g, '\\n');
const publicKeyFormatted = publicKey.replace(/\n/g, '\\n');

console.log(`WALLET_SIGNING_PRIVATE_KEY="${privateKeyFormatted}"`);
console.log(`WALLET_SIGNING_PUBLIC_KEY="${publicKeyFormatted}"`);
console.log(`WALLET_ENCRYPTION_KEY="${encryptionKey}"`);
console.log(`WALLET_CHECKSUM_SECRET="${checksumSecret}"`);

console.log('\n⚠️  SECURITY WARNING:');
console.log('- Store these keys securely');
console.log('- Never commit them to version control');
console.log('- Use different keys for production');
console.log('- Rotate keys periodically');
console.log('- Consider using a key management service (AWS KMS, etc.)');
