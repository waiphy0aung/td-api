import crypto from 'crypto';

export type KeyPair = {
  publicKey: string;
  privateKey: string;
};

// Generate RSA key pair for transaction signing
export const generateKeyPair = (): KeyPair => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  return { publicKey, privateKey };
};

// Sign transaction data with private key
export const signTransaction = (
  data: {
    walletId: string;
    type: string;
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
    timestamp: string;
  },
  privateKey: string
): string => {
  const dataString = JSON.stringify(data);
  const sign = crypto.createSign('SHA256');
  sign.update(dataString);
  sign.end();
  return sign.sign(privateKey, 'base64');
};

// Verify transaction signature with public key
export const verifyTransactionSignature = (
  data: {
    walletId: string;
    type: string;
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
    timestamp: string;
  },
  signature: string,
  publicKey: string
): boolean => {
  try {
    const dataString = JSON.stringify(data);
    const verify = crypto.createVerify('SHA256');
    verify.update(dataString);
    verify.end();
    return verify.verify(publicKey, signature, 'base64');
  } catch {
    return false;
  }
};

// Hash transaction (blockchain-style chaining)
export const hashTransaction = (
  walletId: string,
  amount: number,
  balanceAfter: number,
  previousHash: string,
  nonce: string
): string => {
  const data = `${walletId}:${amount}:${balanceAfter}:${previousHash}:${nonce}`;
  return crypto.createHash('sha256').update(data).digest('hex');
};

// Generate cryptographic nonce (prevents replay attacks)
export const generateNonce = (): string => {
  return crypto.randomBytes(16).toString('hex');
};

// Calculate balance checksum using HMAC
export const calculateBalanceChecksum = (
  walletId: string,
  balance: number,
  secret: string
): string => {
  const data = `${walletId}:${balance}`;
  return crypto.createHmac('sha256', secret).update(data).digest('hex');
};

// Encrypt sensitive data (bank details, etc.)
export const encryptData = (data: string, encryptionKey: string): string => {
  const iv = crypto.randomBytes(16);
  const key = crypto.scryptSync(encryptionKey, 'salt', 32);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  let encrypted = cipher.update(data, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  // Return iv:authTag:encrypted
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
};

// Decrypt sensitive data
export const decryptData = (encryptedData: string, encryptionKey: string): string => {
  const [ivHex, authTagHex, encrypted] = encryptedData.split(':');

  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const key = crypto.scryptSync(encryptionKey, 'salt', 32);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
};

// Verify hash chain integrity
export const verifyHashChain = (transaction: {
  walletId: string;
  amount: number;
  balanceAfter: number;
  previousHash: string;
  nonce: string;
  hash: string;
}): boolean => {
  const calculatedHash = hashTransaction(
    transaction.walletId,
    transaction.amount,
    transaction.balanceAfter,
    transaction.previousHash,
    transaction.nonce
  );
  return calculatedHash === transaction.hash;
};

// Encrypt private key for storage
export const encryptPrivateKey = (privateKey: string, masterKey: string): string => {
  return encryptData(privateKey, masterKey);
};

// Decrypt private key from storage
export const decryptPrivateKey = (
  encryptedPrivateKey: string,
  masterKey: string
): string => {
  return decryptData(encryptedPrivateKey, masterKey);
};
