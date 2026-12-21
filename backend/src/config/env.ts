import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { buildCorsOrigins } from './cors';

const candidateEnvPaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../.env'),
];
const envPath = candidateEnvPaths.find((p) => fs.existsSync(p));
if (process.env.NODE_ENV !== 'test' && envPath) {
  dotenv.config({ path: envPath });
}

const stripTrailingSlash = (url: string): string => url.trim().replace(/\/+$/, '');

const cleanEnvValue = (value: string | undefined, fallback = ''): string => {
  const trimmed = (value ?? fallback).trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
};

const isProduction = process.env.NODE_ENV === 'production';
const inferredAppUrl = stripTrailingSlash(
  process.env.APP_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    (isProduction ? 'https://storyart-backend.onrender.com' : 'http://localhost:5000')
);
const isRenderRuntime =
  process.env.RENDER === 'true' || Boolean(process.env.RENDER_EXTERNAL_URL);
const isHostedHttps =
  isProduction || isRenderRuntime || inferredAppUrl.startsWith('https://');
const frontendUrl = stripTrailingSlash(
  process.env.FRONTEND_URL ||
    (isHostedHttps ? 'https://storyart-beta.vercel.app' : 'http://localhost:3000')
);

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

const cleanedSmtpUser = cleanEnvValue(process.env.SMTP_USER);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: isProduction,
  isHostedHttps,
  isTest: process.env.NODE_ENV === 'test',
  host: process.env.HOST || '0.0.0.0',
  port: Number(process.env.PORT || 5000),
  appUrl: inferredAppUrl,
  frontendUrl,
  corsOrigins: buildCorsOrigins(process.env.CORS_ORIGINS, frontendUrl, isProduction),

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

  emailProvider: cleanEnvValue(process.env.EMAIL_PROVIDER, 'smtp').toLowerCase(),
  smtpHost: cleanEnvValue(process.env.SMTP_HOST),
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: cleanedSmtpUser,
  smtpPass: cleanEnvValue(process.env.SMTP_PASS),
  smtpRelaySecret: cleanEnvValue(process.env.SMTP_RELAY_SECRET),
  smtpTransportUrl:
    cleanEnvValue(process.env.SMTP_TRANSPORT_URL) ||
    (isRenderRuntime && /^https:\/\//i.test(frontendUrl)
      ? `${frontendUrl}/api/smtp-transport`
      : ''),
  emailFrom:
    cleanEnvValue(process.env.EMAIL_FROM) ||
    (cleanedSmtpUser
      ? `STORY ART <${cleanedSmtpUser}>`
      : 'STORY ART <concierge@storyart.gallery>'),
  resendApiKey: cleanEnvValue(process.env.RESEND_API_KEY),
  brevoApiKey: cleanEnvValue(process.env.BREVO_API_KEY),
  emailWebhookUrl: cleanEnvValue(process.env.EMAIL_WEBHOOK_URL),
  emailWebhookSecret: cleanEnvValue(process.env.EMAIL_WEBHOOK_SECRET),

  smsProvider: (process.env.SMS_PROVIDER || 'twilio').toLowerCase(),
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER || '',
  fast2smsApiKey: process.env.FAST2SMS_API_KEY || '',
  fast2smsRoute: process.env.FAST2SMS_ROUTE || 'q',
  smsWebhookUrl: process.env.SMS_WEBHOOK_URL || '',
  smsWebhookSecret: process.env.SMS_WEBHOOK_SECRET || '',

  otpExpiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES || 5),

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
    (env.emailProvider === 'brevo' && env.brevoApiKey) ||
      (env.emailProvider === 'resend' && env.resendApiKey) ||
      Boolean(env.smtpTransportUrl && (env.smtpRelaySecret || env.smtpPass)) ||
      Boolean(env.emailWebhookUrl) ||
      Boolean(env.brevoApiKey) ||
      Boolean(env.resendApiKey) ||
      (env.smtpHost && env.smtpUser && env.smtpPass)
  ),
  smsConfigured: Boolean(
    (env.smsProvider === 'twilio' &&
      env.twilioAccountSid &&
      env.twilioAuthToken &&
      env.twilioFromNumber) ||
      (env.smsProvider === 'fast2sms' && env.fast2smsApiKey) ||
      (env.smsProvider === 'webhook' && env.smsWebhookUrl)
  ),
  redisConfigured: Boolean(env.redisUrl),
};
