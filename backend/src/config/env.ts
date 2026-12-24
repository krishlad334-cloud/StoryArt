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

const isLocalHostname = (url: string): boolean => {
  try {
    const { hostname } = new URL(url);
    return hostname === 'localhost' || hostname === '127.0.0.1';
  } catch {
    return true;
  }
};

export interface GcsCredentialsConfig {
  bucketName: string;
  projectId: string;
  clientEmail: string;
  privateKey: string;
  publicBaseUrl: string;
  makePublicAcl: boolean;
  keyFilePath: string;
  configured: boolean;
}

export const normalizePrivateKey = (raw: string): string =>
  cleanEnvValue(raw).replace(/\\n/g, '\n');

export const parseGcsServiceAccountJson = (
  rawJson: string
): { projectId?: string; clientEmail?: string; privateKey?: string } => {
  const cleaned = cleanEnvValue(rawJson);
  if (!cleaned) return {};

  const candidates = [cleaned];
  if (!cleaned.startsWith('{')) {
    try {
      candidates.push(Buffer.from(cleaned, 'base64').toString('utf8'));
    } catch {
      // ignore invalid base64
    }
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as Record<string, unknown>;
      return {
        projectId: typeof parsed.project_id === 'string' ? parsed.project_id.trim() : undefined,
        clientEmail: typeof parsed.client_email === 'string' ? parsed.client_email.trim() : undefined,
        privateKey:
          typeof parsed.private_key === 'string'
            ? normalizePrivateKey(parsed.private_key)
            : undefined,
      };
    } catch {
      // try next candidate
    }
  }
  return {};
};

const parsedGcsJson = parseGcsServiceAccountJson(
  process.env.GCS_CREDENTIALS_JSON || process.env.GOOGLE_CLOUD_CREDENTIALS_JSON || ''
);
const gcsBucketName = cleanEnvValue(process.env.GCS_BUCKET_NAME || process.env.GOOGLE_CLOUD_STORAGE_BUCKET);
const gcsProjectId = cleanEnvValue(process.env.GCS_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT) || parsedGcsJson.projectId || '';
const gcsClientEmail = cleanEnvValue(process.env.GCS_CLIENT_EMAIL) || parsedGcsJson.clientEmail || '';
const gcsPrivateKey = normalizePrivateKey(process.env.GCS_PRIVATE_KEY || '') || parsedGcsJson.privateKey || '';
const gcsKeyFilePath = cleanEnvValue(process.env.GOOGLE_APPLICATION_CREDENTIALS);
const gcsPublicBaseUrl = stripTrailingSlash(
  cleanEnvValue(process.env.GCS_PUBLIC_BASE_URL) ||
    (gcsBucketName ? `https://storage.googleapis.com/${gcsBucketName}` : '')
);
const gcsMakePublicAcl = cleanEnvValue(process.env.GCS_MAKE_PUBLIC).toLowerCase() === 'true';
const gcsConfigured = Boolean(
  gcsBucketName &&
    ((gcsProjectId && gcsClientEmail && gcsPrivateKey) || Boolean(gcsKeyFilePath))
);

const productionFrontendOrigin = 'https://storyart-beta.vercel.app';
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
const rawFrontendUrl = stripTrailingSlash(process.env.FRONTEND_URL || '');
const frontendUrl =
  rawFrontendUrl && (!isHostedHttps || !isLocalHostname(rawFrontendUrl))
    ? rawFrontendUrl
    : isHostedHttps
    ? productionFrontendOrigin
    : 'http://localhost:3000';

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

  storageProvider: cleanEnvValue(process.env.STORAGE_PROVIDER, 'auto').toLowerCase(),
  gcsBucketName,
  gcsProjectId,
  gcsClientEmail,
  gcsPrivateKey,
  gcsKeyFilePath,
  gcsPublicBaseUrl,
  gcsMakePublicAcl,
  gcsConfigured,

  razorpayKeyId: cleanEnvValue(process.env.RAZORPAY_KEY_ID),
  razorpayKeySecret: cleanEnvValue(process.env.RAZORPAY_KEY_SECRET),
  razorpayWebhookSecret: cleanEnvValue(process.env.RAZORPAY_WEBHOOK_SECRET),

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
    (isHostedHttps
      ? `${/^https:\/\//i.test(frontendUrl) ? frontendUrl : productionFrontendOrigin}/api/smtp-transport`
      : ''),
  emailFrom:
    cleanEnvValue(process.env.EMAIL_FROM) ||
    (cleanedSmtpUser
      ? `STORY ART <${cleanedSmtpUser}>`
      : 'STORY ART <concierge@storyart.gallery>'),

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

const cloudinaryReady = Boolean(
  env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret
);

const resolvedMediaProvider: 'gcs' | 'cloudinary' | 'local_fallback' =
  env.storageProvider === 'local'
    ? 'local_fallback'
    : env.storageProvider === 'cloudinary' && cloudinaryReady
      ? 'cloudinary'
      : env.gcsConfigured
        ? 'gcs'
        : cloudinaryReady
          ? 'cloudinary'
          : 'local_fallback';

export const integrationStatus = {
  gcsConfigured: env.gcsConfigured,
  cloudinaryConfigured: cloudinaryReady,
  mediaProvider: resolvedMediaProvider,
  razorpayConfigured: Boolean(env.razorpayKeyId && env.razorpayKeySecret),
  razorpayMode: !env.razorpayKeyId || !env.razorpayKeySecret
    ? ('unconfigured' as const)
    : env.razorpayKeyId.startsWith('rzp_live_')
      ? ('live' as const)
      : ('test' as const),
  razorpayWebhookConfigured: Boolean(env.razorpayWebhookSecret),
  shiprocketConfigured: Boolean(env.shiprocketEmail && env.shiprocketPassword),
  emailConfigured: Boolean(
    (env.smtpHost && env.smtpUser && env.smtpPass) ||
      Boolean(env.smtpTransportUrl && (env.smtpRelaySecret || env.smtpPass))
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
