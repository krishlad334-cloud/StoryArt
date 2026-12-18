import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

const candidateEnvPaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../.env'),
];
const envPath = candidateEnvPaths.find((p) => fs.existsSync(p));
dotenv.config(envPath ? { path: envPath } : undefined);

const stripTrailingSlash = (url: string): string => url.trim().replace(/\/+$/, '');

const parseCsv = (value: string | undefined, fallback: string[]): string[] => {
  if (!value) return fallback.map(stripTrailingSlash);
  return value
    .split(',')
    .map(stripTrailingSlash)
    .filter(Boolean);
};

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) {
  const requiredSecrets = [
    'JWT_ACCESS_SECRET',
    'JWT_REFRESH_SECRET',
    'DOWNLOAD_SIGNING_SECRET',
  ];
  const missingSecrets = requiredSecrets.filter((key) => {
    const value = process.env[key];
    return !value || value.length < 32;
  });
  if (!process.env.MONGODB_URI) {
    missingSecrets.push('MONGODB_URI');
  }
  if (missingSecrets.length > 0) {
    throw new Error(
      `[Config] Production requires MONGODB_URI and secrets of at least 32 characters: ${missingSecrets.join(', ')}`
    );
  }
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: isProduction,
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT || 5000),
  appUrl: stripTrailingSlash(
    process.env.APP_URL ||
      (isProduction ? 'https://storyart-backend.onrender.com' : 'http://localhost:5000')
  ),
  frontendUrl: stripTrailingSlash(
    process.env.FRONTEND_URL ||
      (isProduction ? 'https://storyart-beta.vercel.app' : 'http://localhost:3000')
  ),
  corsOrigins: parseCsv(
    process.env.CORS_ORIGINS,
    isProduction
      ? ['https://storyart-beta.vercel.app', 'http://localhost:3000']
      : ['http://localhost:3000', 'http://127.0.0.1:3000', 'https://storyart-beta.vercel.app']
  ).concat(
    stripTrailingSlash(
      process.env.FRONTEND_URL ||
        (isProduction ? 'https://storyart-beta.vercel.app' : 'http://localhost:3000')
    )
  ).filter((origin, index, origins) => Boolean(origin) && origins.indexOf(origin) === index),

  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/story_art',

  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || 'story-art-dev-access-secret-change-in-production-min-32',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'story-art-dev-refresh-secret-change-in-production-min-32',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,

  redisUrl: process.env.REDIS_URL || '',

  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',

  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',

  shiprocketEmail: process.env.SHIPROCKET_EMAIL || '',
  shiprocketPassword: process.env.SHIPROCKET_PASSWORD || '',
  shiprocketWebhookToken: process.env.SHIPROCKET_WEBHOOK_TOKEN || '',
  shiprocketPickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION || 'Primary',

  emailProvider: process.env.EMAIL_PROVIDER || 'smtp',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  emailFrom: process.env.EMAIL_FROM || 'STORY ART <concierge@storyart.gallery>',
  resendApiKey: process.env.RESEND_API_KEY || '',

  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 10),
  reservationTimeoutMinutes: Number(process.env.RESERVATION_TIMEOUT_MINUTES || 20),
  taxRatePercent: Number(process.env.TAX_RATE_PERCENT || 12),
  defaultShippingFee: Number(process.env.DEFAULT_SHIPPING_FEE || 199),
  freeShippingThreshold: Number(process.env.FREE_SHIPPING_THRESHOLD || 2999),
  auctionPaymentDeadlineHours: Number(process.env.AUCTION_PAYMENT_DEADLINE_HOURS || 24),
  downloadSigningSecret:
    process.env.DOWNLOAD_SIGNING_SECRET || 'story-art-dev-download-signing-secret',
};

export const integrationStatus = {
  cloudinaryConfigured: Boolean(
    env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret
  ),
  razorpayConfigured: Boolean(env.razorpayKeyId && env.razorpayKeySecret),
  razorpayWebhookConfigured: Boolean(env.razorpayWebhookSecret),
  shiprocketConfigured: Boolean(env.shiprocketEmail && env.shiprocketPassword),
  emailConfigured: Boolean(
    (env.emailProvider === 'resend' && env.resendApiKey) ||
      (env.smtpHost && env.smtpUser && env.smtpPass)
  ),
  redisConfigured: Boolean(env.redisUrl),
};
