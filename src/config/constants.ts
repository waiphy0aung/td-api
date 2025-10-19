export const BET_LIMITS = {
  MIN_AMOUNT: 100,
  MAX_AMOUNT: 1_000_000,
  MAX_ITEMS_PER_BATCH: 100,
} as const;

export const CACHE_TTL = {
  DRAWS_TODAY: 5,
  DRAWS_HISTORY: 60,
  BET_DETAIL: 60,
} as const;

export const PASSWORD_POLICY = {
  MIN_LENGTH: 8,
  REQUIRE_UPPERCASE: true,
  REQUIRE_LOWERCASE: true,
  REQUIRE_NUMBER: true,
} as const;
