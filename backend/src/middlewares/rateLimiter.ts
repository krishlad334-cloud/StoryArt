import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

export const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:
    env.isTest || (!env.isProd && process.env.E2E_HIGH_RATE_LIMIT === 'true')
      ? 5000
      : 600,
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
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Bidding rate limit reached. Please wait a moment.',
    code: 'BID_RATE_LIMITED',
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
