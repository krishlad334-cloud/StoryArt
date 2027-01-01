import rateLimit, {
  MemoryStore,
  type ClientRateLimitInfo,
  type Options,
  type Store,
} from 'express-rate-limit';
import { getRedisClient } from '../config/redis';
import { env } from '../config/env';

const REDIS_INCR_LUA = `
local hits = redis.call('INCR', KEYS[1])
if hits == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('PTTL', KEYS[1])
return {hits, ttl}
`;

/**
 * Adaptive rate-limit store that persists counters in Redis when REDIS_URL is connected
 * and transparently falls back to in-process MemoryStore otherwise.
 */
class AdaptiveRedisStore implements Store {
  private windowMs = 15 * 60 * 1000;
  readonly prefix: string;
  readonly localKeys = false;
  private readonly fallback = new MemoryStore();

  constructor(keyPrefix: string) {
    this.prefix = keyPrefix;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
    this.fallback.init(options);
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const redis = getRedisClient();
    if (!redis) {
      return this.fallback.increment(key);
    }
    try {
      const result = (await redis.eval(
        REDIS_INCR_LUA,
        1,
        `${this.prefix}:${key}`,
        String(this.windowMs)
      )) as [number, number];
      const totalHits = Number(result?.[0] ?? 1);
      const ttlMs = Number(result?.[1] ?? this.windowMs);
      const resetTime = new Date(Date.now() + (ttlMs > 0 ? ttlMs : this.windowMs));
      return { totalHits, resetTime };
    } catch {
      return this.fallback.increment(key);
    }
  }

  async decrement(key: string): Promise<void> {
    const redis = getRedisClient();
    if (!redis) {
      await this.fallback.decrement(key);
      return;
    }
    try {
      await redis.decr(`${this.prefix}:${key}`);
    } catch {
      await this.fallback.decrement(key);
    }
  }

  async resetKey(key: string): Promise<void> {
    const redis = getRedisClient();
    if (!redis) {
      await this.fallback.resetKey(key);
      return;
    }
    try {
      await redis.del(`${this.prefix}:${key}`);
    } catch {
      await this.fallback.resetKey(key);
    }
  }
}

export const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:
    env.isTest || (!env.isProd && process.env.E2E_HIGH_RATE_LIMIT === 'true')
      ? 5000
      : 600,
  store: new AdaptiveRedisStore('rl:general'),
  skip: (req) => req.method === 'OPTIONS',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests, please try again shortly.',
    code: 'RATE_LIMITED',
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:
    env.isTest || (!env.isProd && process.env.E2E_HIGH_RATE_LIMIT === 'true')
      ? 1000
      : 40,
  store: new AdaptiveRedisStore('rl:auth'),
  skip: (req) => req.method === 'OPTIONS',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
    code: 'AUTH_RATE_LIMITED',
  },
});

export const bidRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.isTest ? 500 : 45,
  store: new AdaptiveRedisStore('rl:bid'),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Bidding rate limit reached. Please wait a moment.',
    code: 'BID_RATE_LIMITED',
  },
});

export const telemetryRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: env.isTest ? 200 : 20,
  store: new AdaptiveRedisStore('rl:telemetry'),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many error reports submitted.',
    code: 'TELEMETRY_RATE_LIMITED',
  },
});

export const inquiryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 500 : 12,
  store: new AdaptiveRedisStore('rl:inquiry'),
  skip: (req) => req.method === 'OPTIONS',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many inquiry requests from this network. Please wait a few minutes.',
    code: 'INQUIRY_RATE_LIMITED',
  },
});

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_WINDOW_MS = 10 * 60 * 1000;

interface FailedLoginBucket {
  count: number;
  resetAt: number;
  lockedUntil: number;
}

const failedLoginBuckets = new Map<string, FailedLoginBucket>();

const normalizeLoginBucketKey = (identifier: string): string =>
  identifier.trim().toLowerCase();

export const assertLoginNotLocked = (identifier: string): void => {
  const key = normalizeLoginBucketKey(identifier);
  if (!key) return;
  const entry = failedLoginBuckets.get(key);
  if (!entry) return;
  const now = Date.now();
  if (entry.lockedUntil > now) {
    const remainingMin = Math.max(1, Math.ceil((entry.lockedUntil - now) / 60000));
    throw new Error(`LOGIN_LOCKED:${remainingMin}`);
  }
  if (entry.resetAt <= now) {
    failedLoginBuckets.delete(key);
  }
};

export const recordFailedLoginAttempt = (identifier: string): { locked: boolean; retryMinutes: number } => {
  const key = normalizeLoginBucketKey(identifier);
  if (!key) return { locked: false, retryMinutes: 0 };
  const now = Date.now();
  const current = failedLoginBuckets.get(key);
  const active =
    current && current.resetAt > now
      ? current
      : { count: 0, resetAt: now + LOGIN_LOCK_WINDOW_MS, lockedUntil: 0 };

  active.count += 1;
  if (active.count >= MAX_FAILED_LOGIN_ATTEMPTS) {
    active.lockedUntil = now + LOGIN_LOCK_WINDOW_MS;
  }
  failedLoginBuckets.set(key, active);

  if (failedLoginBuckets.size > 5000) {
    for (const [k, v] of failedLoginBuckets.entries()) {
      if (v.resetAt <= now && v.lockedUntil <= now) {
        failedLoginBuckets.delete(k);
      }
    }
  }

  return {
    locked: active.lockedUntil > now,
    retryMinutes: Math.max(1, Math.ceil(LOGIN_LOCK_WINDOW_MS / 60000)),
  };
};

export const clearFailedLoginAttempts = (identifier: string): void => {
  const key = normalizeLoginBucketKey(identifier);
  if (key) {
    failedLoginBuckets.delete(key);
  }
};
