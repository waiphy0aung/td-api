import Joi from 'joi';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(4000),
  DATABASE_URL: Joi.string().required(),
  REDIS_URL: Joi.string().required(),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  ACCESS_TTL_MIN: Joi.number().default(15),
  REFRESH_TTL_DAYS: Joi.number().default(30),
  TZ: Joi.string().default('Asia/Yangon'),
  DRAW_WINDOW_MORNING_START: Joi.string().default('09:00'),
  DRAW_WINDOW_MORNING_END: Joi.string().default('12:30'),
  DRAW_WINDOW_AFTERNOON_START: Joi.string().default('14:00'),
  DRAW_WINDOW_AFTERNOON_END: Joi.string().default('16:30'),
  ALLOWED_ORIGINS: Joi.string().default('http://localhost:19006'),
  BCRYPT_ROUNDS: Joi.number().default(12),
  RATE_LIMIT_WINDOW_MS: Joi.number().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: Joi.number().default(100),

  // Wallet Cryptography
  WALLET_SIGNING_PRIVATE_KEY: Joi.string().required(),
  WALLET_SIGNING_PUBLIC_KEY: Joi.string().required(),
  WALLET_ENCRYPTION_KEY: Joi.string().min(32).required(),
  WALLET_CHECKSUM_SECRET: Joi.string().min(32).required(),
}).unknown();

const { error, value: envVars } = envSchema.validate(process.env);

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

export type EnvConfig = {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  redisUrl: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  accessTtlMin: number;
  refreshTtlDays: number;
  tz: string;
  drawWindows: {
    morning: { start: string; end: string };
    afternoon: { start: string; end: string };
  };
  allowedOrigins: string[];
  bcryptRounds: number;
  rateLimit: {
    windowMs: number;
    max: number;
  };
  // Wallet crypto
  walletSigningPrivateKey: string;
  walletSigningPublicKey: string;
  walletEncryptionKey: string;
  walletChecksumSecret: string;
};

export const config: EnvConfig = {
  nodeEnv: envVars.NODE_ENV,
  port: envVars.PORT,
  databaseUrl: envVars.DATABASE_URL,
  redisUrl: envVars.REDIS_URL,
  jwtAccessSecret: envVars.JWT_ACCESS_SECRET,
  jwtRefreshSecret: envVars.JWT_REFRESH_SECRET,
  accessTtlMin: envVars.ACCESS_TTL_MIN,
  refreshTtlDays: envVars.REFRESH_TTL_DAYS,
  tz: envVars.TZ,
  drawWindows: {
    morning: {
      start: envVars.DRAW_WINDOW_MORNING_START,
      end: envVars.DRAW_WINDOW_MORNING_END,
    },
    afternoon: {
      start: envVars.DRAW_WINDOW_AFTERNOON_START,
      end: envVars.DRAW_WINDOW_AFTERNOON_END,
    },
  },
  allowedOrigins: envVars.ALLOWED_ORIGINS.split(',').map((s: string) => s.trim()),
  bcryptRounds: envVars.BCRYPT_ROUNDS,
  rateLimit: {
    windowMs: envVars.RATE_LIMIT_WINDOW_MS,
    max: envVars.RATE_LIMIT_MAX,
  },
  // Wallet crypto
  walletSigningPrivateKey: envVars.WALLET_SIGNING_PRIVATE_KEY,
  walletSigningPublicKey: envVars.WALLET_SIGNING_PUBLIC_KEY,
  walletEncryptionKey: envVars.WALLET_ENCRYPTION_KEY,
  walletChecksumSecret: envVars.WALLET_CHECKSUM_SECRET,
};
