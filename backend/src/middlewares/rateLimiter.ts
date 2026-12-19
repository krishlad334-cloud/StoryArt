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
      : 80,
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
