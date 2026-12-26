import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { env, integrationStatus } from '../../config/env';
import { isAllowedCorsOrigin } from '../../config/cors';
import { authenticate, AuthenticatedRequest, optionalAuth } from '../../middlewares/auth';
import {
  assertLoginNotLocked,
  authRateLimiter,
  clearFailedLoginAttempts,
  recordFailedLoginAttempt,
} from '../../middlewares/rateLimiter';
import { escapeHtml } from '../../utils/sanitize';
import { validateRequest } from '../../middlewares/validateRequest';
import { RegistrationOtp } from '../../models/RegistrationOtp';
import { IUser, User } from '../../models/User';
import { sendEmail, wrapStoryArtEmail } from '../../services/emailService';
import { dispatchNotification } from '../../services/notificationService';
import { sendSms } from '../../services/smsService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  clearAuthCookies,
  hashToken,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt';
import { getRolePermissions } from '../../utils/permissions';
import { hashPassword, verifyPassword } from '../../utils/password';
import {
  isPhoneIdentifier,
  maskEmailAddress,
  maskMobileNumber,
  normalizeMobileNumber,
} from '../../utils/phone';
import {
  changePasswordSchema,
  checkRegistrationSchema,
  completeRegistrationSchema,
  forgotSchema,
  loginSchema,
  registerSchema,
  resetSchema,
  sendRegistrationOtpSchema,
  updateProfileSchema,
  verifyRegistrationOtpSchema,
} from '../../validators/auth.validators';

const router = Router();

const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const MAX_OTP_RESENDS = 5;
const COMPLETION_WINDOW_MS = 5 * 60 * 1000;

/** Track short-lived HMAC session digests so resent/retried OTPs never repeat a prior 6-digit code. */
const recentOtpFingerprints = new Map<string, Array<{ digest: string; expiresAtMs: number }>>();

const computeSaltedOtpHash = (otp: string, salt: string, email: string): string =>
  crypto
    .createHmac('sha256', env.jwtAccessSecret)
    .update(`otp:${email.toLowerCase()}:${salt}:${otp}`)
    .digest('hex');

const computeSessionOtpDigest = (
  otp: string,
  email: string,
  normalizedMobile: string
): string =>
  crypto
    .createHmac('sha256', env.jwtAccessSecret)
    .update(`session:${email.toLowerCase()}:${normalizedMobile}:${otp}`)
    .digest('hex');

const generateUniqueSixDigitOtp = (
  email: string,
  normalizedMobile: string,
  existingDigests: string[],
  expiryMs: number
): { otp: string; sessionDigest: string; updatedDigests: string[] } => {
  const key = `${email.toLowerCase()}:${normalizedMobile}`;
  const now = Date.now();
  const activeEntries = (recentOtpFingerprints.get(key) ?? []).filter(
    (entry) => entry.expiresAtMs > now
  );
  const blockedDigests = new Set<string>([
    ...existingDigests,
    ...activeEntries.map((entry) => entry.digest),
  ]);

  let otp = '';
  let sessionDigest = '';
  for (let i = 0; i < 20; i += 1) {
    const candidate = crypto.randomInt(100000, 1000000).toString();
    const digest = computeSessionOtpDigest(candidate, email, normalizedMobile);
    if (!blockedDigests.has(digest)) {
      otp = candidate;
      sessionDigest = digest;
      break;
    }
  }

  if (!otp) {
    otp = crypto.randomInt(100000, 1000000).toString();
    sessionDigest = computeSessionOtpDigest(otp, email, normalizedMobile);
  }

  const nextEntries = [
    ...activeEntries.slice(-9),
    { digest: sessionDigest, expiresAtMs: now + expiryMs },
  ];
  recentOtpFingerprints.set(key, nextEntries);
  if (recentOtpFingerprints.size > 2000) {
    for (const [k, entries] of recentOtpFingerprints.entries()) {
      if (entries.every((e) => e.expiresAtMs <= now)) {
        recentOtpFingerprints.delete(k);
      }
    }
  }

  return {
    otp,
    sessionDigest,
    updatedDigests: [...existingDigests.slice(-9), sessionDigest],
  };
};

const timingSafeHashMatch = (rawCandidate: string, storedHash?: string): boolean => {
  if (!storedHash) return false;
  const candidateBuf = Buffer.from(hashToken(rawCandidate), 'hex');
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (candidateBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, storedBuf);
};

const timingSafeHexEqual = (leftHex: string, rightHex?: string): boolean => {
  if (!rightHex) return false;
  const leftBuf = Buffer.from(leftHex, 'hex');
  const rightBuf = Buffer.from(rightHex, 'hex');
  if (leftBuf.length !== rightBuf.length) return false;
  return crypto.timingSafeEqual(leftBuf, rightBuf);
};

export const serializeUser = (user: {
  _id: unknown;
  name: string;
  username?: string;
  email: string;
  mobile: string;
  role: string;
  accountStatus: string;
  emailVerified: boolean;
  mobileVerified?: boolean;
  createdAt: Date;
}) => ({
  _id: user._id,
  name: user.name,
  username: user.username,
  email: user.email,
  mobile: user.mobile,
  role: user.role,
  permissions: getRolePermissions(user.role),
  accountStatus: user.accountStatus,
  emailVerified: user.emailVerified,
  mobileVerified: Boolean(user.mobileVerified),
  createdAt: user.createdAt,
});

const ensureIdentityAvailable = async (email: string, mobile: string, normalizedMobile: string) => {
  const existing = await User.findOne({
    $or: [
      { email },
      ...(normalizedMobile ? [{ normalizedMobile }] : []),
      { mobile },
    ],
  })
    .select('email mobile normalizedMobile')
    .lean();

  if (!existing) return;

  if (existing.email === email) {
    throw new AppError(
      'An account with this email address already exists. Please sign in instead.',
      409,
      'EMAIL_EXISTS'
    );
  }
  throw new AppError(
    'An account with this mobile number already exists. Please sign in instead.',
    409,
    'MOBILE_EXISTS'
  );
};

const LOGIN_USER_FIELDS =
  '_id name username email mobile role accountStatus emailVerified mobileVerified passwordHash createdAt';

const issueUserSession = async (
  user: Pick<IUser, '_id' | 'role'>,
  req: Request,
  res: Response,
  options?: { upgradedPasswordHash?: string; upgradeRawPassword?: string }
) => {
  const familyId = crypto.randomUUID();
  const accessToken = signAccessToken({ userId: String(user._id), role: user.role });
  const refreshToken = signRefreshToken({
    userId: String(user._id),
    role: user.role,
    sessionId: familyId,
  });

  const now = new Date();
  const entry = {
    tokenHash: hashToken(refreshToken),
    familyId,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    createdAt: now,
  };

  setAuthCookies(res, accessToken, refreshToken, req);

  const persistSession = async () => {
    const passwordHash =
      options?.upgradedPasswordHash ||
      (options?.upgradeRawPassword ? await hashPassword(options.upgradeRawPassword) : undefined);

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          lastLoginAt: now,
          ...(passwordHash ? { passwordHash } : {}),
        },
        $push: { refreshTokens: { $each: [entry], $slice: -10 } },
      }
    );
  };

  if (env.isTest) {
    await persistSession();
  } else {
    // Send login response immediately once credentials are verified; persist session/rehash off the critical path
    void persistSession().catch((err) => {
      console.error('[Auth] Deferred session persistence error:', err);
    });
  }

  return { accessToken, refreshToken };
};

const completeVerifiedRegistration = async (
  params: { verificationId: string; completionToken: string; password: string },
  req: Request,
  res: Response
) => {
  if (!mongoose.Types.ObjectId.isValid(params.verificationId)) {
    throw new AppError('Invalid verification session', 400, 'INVALID_VERIFICATION_ID');
  }

  // Run OTP session lookup and password hashing concurrently to cut registration latency
  const [record, passwordHash] = await Promise.all([
    RegistrationOtp.findOne({
      _id: params.verificationId,
      verifiedAt: { $ne: null },
      completionExpiresAt: { $gt: new Date() },
    }).lean(),
    hashPassword(params.password),
  ]);

  if (!record || !timingSafeHashMatch(params.completionToken, record.completionTokenHash)) {
    throw new AppError(
      'Verification session has expired or is invalid. Please verify OTP again.',
      400,
      'VERIFICATION_EXPIRED'
    );
  }

  await ensureIdentityAvailable(record.email, record.mobile, record.normalizedMobile);

  // Atomically consume the verified token before creating the user so replays fail
  const consumed = await RegistrationOtp.findOneAndDelete({
    _id: record._id,
    completionTokenHash: record.completionTokenHash,
  });
  if (!consumed) {
    throw new AppError(
      'Verification token has already been used. Please register again.',
      409,
      'VERIFICATION_CONSUMED'
    );
  }

  const userId = new mongoose.Types.ObjectId();
  const familyId = crypto.randomUUID();
  const accessToken = signAccessToken({ userId: String(userId), role: 'customer' });
  const refreshToken = signRefreshToken({
    userId: String(userId),
    role: 'customer',
    sessionId: familyId,
  });
  const now = new Date();

  const user = await User.create({
    _id: userId,
    name: record.name,
    email: record.email,
    mobile: record.mobile,
    normalizedMobile: record.normalizedMobile,
    passwordHash,
    role: 'customer',
    emailVerified: record.channel === 'email',
    mobileVerified: record.channel === 'mobile',
    accountStatus: 'active',
    lastLoginAt: now,
    refreshTokens: [
      {
        tokenHash: hashToken(refreshToken),
        familyId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdAt: now,
      },
    ],
  });

  setAuthCookies(res, accessToken, refreshToken, req);

  const welcomeNotificationTask = dispatchNotification({
    userId: user._id,
    type: 'auth',
    title: 'Welcome to STORY ART',
    message:
      'Your verified collector account is ready. Explore curated canvas works, custom framing, and our Seven Days Live Auction.',
    link: '/shop',
    emailTo: user.email,
    emailSubject: 'Welcome to STORY ART — Every Frame Tells a Story',
    emailBodyHtml: `<p>Welcome, ${escapeHtml(user.name)}.</p><p>Your Story Art collector account is verified and ready. You can sign in anytime using your email address or mobile number.</p>`,
    ctaLabel: 'Explore Collections',
    ctaUrl: `${env.frontendUrl}/shop`,
  }).catch(() => undefined);

  if (env.isTest) {
    await welcomeNotificationTask;
  }

  return sendSuccess(
    res,
    {
      user: serializeUser(user),
      accessToken,
      refreshToken,
    },
    'Account created and verified successfully',
    201
  );
};

const getChannelCapabilities = () => ({
  emailConfigured: integrationStatus.emailConfigured,
  smsConfigured: integrationStatus.smsConfigured,
  emailAvailable: integrationStatus.emailConfigured || env.isTest,
  smsAvailable: integrationStatus.smsConfigured || env.isTest,
  isProduction: env.isProd || env.isHostedHttps,
});

router.get(
  '/register/channels',
  asyncHandler(async (_req, res) => {
    return sendSuccess(res, {
      ...getChannelCapabilities(),
      otpExpiryMinutes: env.otpExpiryMinutes,
    });
  })
);

router.post(
  '/register/check',
  authRateLimiter,
  validateRequest({ body: checkRegistrationSchema }),
  asyncHandler(async (req, res) => {
    const { email, mobile } = req.body;
    const normalizedMobile = normalizeMobileNumber(mobile);
    if (!normalizedMobile) {
      throw new AppError('Enter a valid mobile number', 400, 'INVALID_MOBILE');
    }

    await ensureIdentityAvailable(email, mobile, normalizedMobile);

    return sendSuccess(res, {
      available: true,
      maskedEmail: maskEmailAddress(email),
      maskedMobile: maskMobileNumber(normalizedMobile),
      channels: getChannelCapabilities(),
    });
  })
);

router.post(
  '/register/send-otp',
  authRateLimiter,
  validateRequest({ body: sendRegistrationOtpSchema }),
  asyncHandler(async (req, res) => {
    const { name, email, mobile, channel, action } = req.body;
    const normalizedMobile = normalizeMobileNumber(mobile);
    if (!normalizedMobile) {
      throw new AppError('Enter a valid mobile number', 400, 'INVALID_MOBILE');
    }

    // Check identity uniqueness and active pending OTP in a single parallel DB roundtrip
    const [, existingPending] = await Promise.all([
      ensureIdentityAvailable(email, mobile, normalizedMobile),
      RegistrationOtp.findOne({
        email,
        normalizedMobile,
        verifiedAt: { $exists: false },
        expiresAt: { $gt: new Date() },
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    // Never auto-send a duplicate OTP on accidental retries/back-and-forth while an OTP is still active;
    // only generate & dispatch a fresh code when switching channels or clicking Resend OTP (action === 'resend').
    if (
      existingPending &&
      existingPending.expiresAt > new Date() &&
      existingPending.channel === channel &&
      action !== 'resend'
    ) {
      const remainingSeconds = Math.max(
        1,
        Math.ceil((existingPending.expiresAt.getTime() - Date.now()) / 1000)
      );
      const remainingCooldownSeconds = Math.max(
        0,
        Math.ceil(
          (OTP_RESEND_COOLDOWN_MS - (Date.now() - existingPending.lastSentAt.getTime())) / 1000
        )
      );
      const maskedTarget =
        channel === 'email' ? maskEmailAddress(email) : maskMobileNumber(normalizedMobile);

      return sendSuccess(
        res,
        {
          verificationId: String(existingPending._id),
          channel: existingPending.channel,
          maskedTarget,
          expiresInSeconds: remainingSeconds,
          resendCooldownSeconds: remainingCooldownSeconds,
          alreadySent: true,
          deliveryStatus: existingPending.deliveryStatus,
          channels: getChannelCapabilities(),
        },
        `Your OTP is still active for ${maskedTarget}. Click Resend OTP only if you need a new code.`,
        200
      );
    }

    if (existingPending) {
      const msSinceLast = Date.now() - existingPending.lastSentAt.getTime();
      if (msSinceLast < OTP_RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - msSinceLast) / 1000);
        throw new AppError(
          `Please wait ${waitSec}s before requesting another OTP code.`,
          429,
          'OTP_RESEND_COOLDOWN'
        );
      }
      if (existingPending.resendCount >= MAX_OTP_RESENDS) {
        throw new AppError(
          'Maximum OTP requests reached for this session. Please try again shortly.',
          429,
          'OTP_MAX_RESENDS'
        );
      }
    }

    const expiryMinutes = Math.max(1, env.otpExpiryMinutes || 5);
    const expiryMs = expiryMinutes * 60 * 1000;
    const { otp, updatedDigests } = generateUniqueSixDigitOtp(
      email,
      normalizedMobile,
      existingPending?.previousOtpDigests ?? [],
      expiryMs
    );
    const expiresAt = new Date(Date.now() + expiryMs);
    const otpSalt = crypto.randomBytes(16).toString('hex');
    const otpHash = computeSaltedOtpHash(otp, otpSalt, email);

    const suppressLiveOtpDispatch =
      env.isTest ||
      (!env.isProd &&
        process.env.E2E_HIGH_RATE_LIMIT === 'true' &&
        /@storyart\.gallery$/i.test(email));

    let deliveryResult: { status: 'sent' | 'skipped' | 'failed'; reason?: string };

    if (suppressLiveOtpDispatch) {
      deliveryResult = { status: 'skipped', reason: 'Suppressed live dispatch in automated test mode' };
    } else if (channel === 'email') {
      if (!integrationStatus.emailConfigured) {
        throw new AppError(
          'Email verification service is pending server configuration (set EMAIL_PROVIDER=smtp, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM in server environment variables).',
          503,
          'EMAIL_PROVIDER_UNCONFIGURED'
        );
      }

      const html = wrapStoryArtEmail(
        'Verify Your Story Art Email',
        `<p>Hello ${escapeHtml(name)},</p>
         <p>Use the one-time verification code below to continue creating your Story Art collector account:</p>
         <div style="margin:24px 0;padding:16px 20px;background:#F8F4EC;border:1px solid #E8D8C5;text-align:center;font-size:28px;font-weight:700;letter-spacing:0.35em;color:#183D34;">
           ${otp}
         </div>
         <p>This code expires in ${expiryMinutes} minutes. If you did not request this code, you can safely ignore this email.</p>`
      );

      deliveryResult = await sendEmail({
        to: email,
        subject: `${otp} is your STORY ART verification code`,
        html,
        text: `Your STORY ART verification code is ${otp}. Valid for ${expiryMinutes} minutes.`,
      });
    } else {
      if (!integrationStatus.smsConfigured) {
        throw new AppError(
          'SMS OTP gateway is currently not configured on the server. Please select Email verification to receive your OTP.',
          503,
          'SMS_PROVIDER_UNCONFIGURED'
        );
      }

      deliveryResult = await sendSms({
        to: normalizedMobile,
        body: `Your STORY ART verification OTP is ${otp}. Valid for ${expiryMinutes} minutes. Never share this code with anyone.`,
      });
    }

    if (deliveryResult.status === 'failed') {
      throw new AppError(
        `Could not deliver verification OTP via ${channel}: ${deliveryResult.reason || 'delivery failed'}`,
        502,
        'OTP_DELIVERY_FAILED'
      );
    }

    const deliveryStatus =
      deliveryResult.status === 'sent' ? 'sent' : 'pending_provider';
    const sentAt = new Date();
    const newOtpId = new mongoose.Types.ObjectId();

    const [, record] = await Promise.all([
      RegistrationOtp.deleteMany({
        _id: { $ne: newOtpId },
        $or: [{ email }, { normalizedMobile }],
        verifiedAt: { $exists: false },
      }),
      RegistrationOtp.create({
        _id: newOtpId,
        name,
        email,
        mobile,
        normalizedMobile,
        channel,
        otpHash,
        otpSalt,
        previousOtpDigests: updatedDigests,
        attempts: 0,
        resendCount: (existingPending?.resendCount ?? -1) + 1,
        lastSentAt: sentAt,
        expiresAt,
        deliveryStatus,
      }),
    ]);

    const maskedTarget =
      channel === 'email' ? maskEmailAddress(email) : maskMobileNumber(normalizedMobile);

    return sendSuccess(
      res,
      {
        verificationId: String(record._id),
        channel,
        maskedTarget,
        expiresInSeconds: expiryMinutes * 60,
        deliveryStatus,
        channels: getChannelCapabilities(),
        ...(suppressLiveOtpDispatch ? { devOtpPreview: otp } : {}),
      },
      deliveryStatus === 'sent'
        ? `Verification OTP sent to ${maskedTarget}`
        : `Verification OTP generated for ${maskedTarget}`,
      200
    );
  })
);

router.post(
  '/register/verify-otp',
  authRateLimiter,
  validateRequest({ body: verifyRegistrationOtpSchema }),
  asyncHandler(async (req, res) => {
    const { verificationId, otp } = req.body;
    if (!mongoose.Types.ObjectId.isValid(verificationId)) {
      throw new AppError('Invalid verification session ID', 400, 'INVALID_VERIFICATION_ID');
    }

    const record = await RegistrationOtp.findOne({
      _id: verificationId,
      verifiedAt: { $exists: false },
    });

    if (!record) {
      throw new AppError(
        'Verification session not found or expired. Please request a new OTP.',
        400,
        'OTP_SESSION_NOT_FOUND'
      );
    }

    if (record.expiresAt <= new Date()) {
      await record.deleteOne();
      throw new AppError('OTP code has expired. Please request a new code.', 400, 'OTP_EXPIRED');
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      await record.deleteOne();
      throw new AppError(
        'Too many incorrect OTP attempts. Please request a fresh verification code.',
        429,
        'OTP_MAX_ATTEMPTS'
      );
    }

    const candidateOtpHash = record.otpSalt
      ? computeSaltedOtpHash(otp, record.otpSalt, record.email)
      : '';
    const otpMatches = Boolean(record.otpHash && timingSafeHexEqual(candidateOtpHash, record.otpHash));

    if (!otpMatches) {
      record.attempts += 1;
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - record.attempts);
      if (remaining === 0) {
        await record.deleteOne();
        throw new AppError(
          'Too many incorrect OTP attempts. Please request a fresh code.',
          429,
          'OTP_MAX_ATTEMPTS'
        );
      }
      await record.save();
      throw new AppError(
        `Incorrect OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        400,
        'INVALID_OTP'
      );
    }

    const completionToken = crypto.randomBytes(24).toString('hex');
    const completionExpiresAt = new Date(Date.now() + COMPLETION_WINDOW_MS);

    record.verifiedAt = new Date();
    record.otpHash = undefined;
    record.otpSalt = undefined;
    record.previousOtpDigests = [];
    record.completionTokenHash = hashToken(completionToken);
    record.completionExpiresAt = completionExpiresAt;
    record.expiresAt = completionExpiresAt;
    await record.save();

    return sendSuccess(
      res,
      {
        verified: true,
        verificationId: String(record._id),
        completionToken,
        channel: record.channel,
        emailVerified: record.channel === 'email',
        mobileVerified: record.channel === 'mobile',
      },
      'OTP verified successfully. Please set your password.'
    );
  })
);

router.post(
  '/register/complete',
  authRateLimiter,
  validateRequest({ body: completeRegistrationSchema }),
  asyncHandler(async (req, res) => {
    const { verificationId, completionToken, password } = req.body;
    return completeVerifiedRegistration(
      { verificationId, completionToken, password },
      req,
      res
    );
  })
);

router.post(
  '/register',
  authRateLimiter,
  validateRequest({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const { verificationId, completionToken, password } = req.body;
    if (!verificationId || !completionToken) {
      throw new AppError(
        'Mandatory email or mobile OTP verification is required before creating an account.',
        400,
        'OTP_VERIFICATION_REQUIRED'
      );
    }
    return completeVerifiedRegistration(
      { verificationId, completionToken, password },
      req,
      res
    );
  })
);

router.post(
  '/login',
  authRateLimiter,
  validateRequest({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const { loginId, email, mobile, password } = req.body;
    const rawIdentifier = String(loginId || email || mobile || '').trim();
    const lowered = rawIdentifier.toLowerCase();

    try {
      assertLoginNotLocked(lowered);
    } catch (lockErr) {
      const msg = lockErr instanceof Error ? lockErr.message : '';
      const minutes = msg.startsWith('LOGIN_LOCKED:') ? msg.split(':')[1] : '10';
      throw new AppError(
        `Too many failed sign-in attempts. Please wait ${minutes} minute(s) or reset your password.`,
        429,
        'LOGIN_THROTTLED'
      );
    }

    let user: IUser | null = null;

    if (lowered.includes('@')) {
      user = (await User.findOne({ email: lowered })
        .select(LOGIN_USER_FIELDS)
        .lean()) as unknown as IUser | null;
    } else if (isPhoneIdentifier(rawIdentifier)) {
      const normalized = normalizeMobileNumber(rawIdentifier);
      user = (await User.findOne({
        $or: [
          ...(normalized ? [{ normalizedMobile: normalized }] : []),
          { mobile: rawIdentifier },
        ],
      })
        .select(LOGIN_USER_FIELDS)
        .lean()) as unknown as IUser | null;
    } else {
      user = (await User.findOne({ username: lowered })
        .select(LOGIN_USER_FIELDS)
        .lean()) as unknown as IUser | null;
    }

    if (!user) {
      recordFailedLoginAttempt(lowered);
      throw new AppError(
        'Invalid email, mobile number, or password',
        401,
        'INVALID_CREDENTIALS'
      );
    }

    if (user.accountStatus === 'blocked') {
      throw new AppError(
        'Your account has been suspended. Please contact support.',
        403,
        'ACCOUNT_BLOCKED'
      );
    }

    const { valid, needsRehash } = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      const throttle = recordFailedLoginAttempt(lowered);
      if (throttle.locked) {
        throw new AppError(
          `Too many failed sign-in attempts. Please wait ${throttle.retryMinutes} minute(s) or reset your password.`,
          429,
          'LOGIN_THROTTLED'
        );
      }
      throw new AppError(
        'Invalid email, mobile number, or password',
        401,
        'INVALID_CREDENTIALS'
      );
    }

    clearFailedLoginAttempts(lowered);
    clearFailedLoginAttempts(user.email);

    const upgradedHash = needsRehash && env.isTest ? await hashPassword(password) : undefined;
    const { accessToken, refreshToken } = await issueUserSession(user, req, res, {
      upgradedPasswordHash: upgradedHash,
      upgradeRawPassword: needsRehash && !env.isTest ? password : undefined,
    });

    return sendSuccess(
      res,
      {
        user: serializeUser(user),
        accessToken,
        refreshToken,
      },
      'Signed in successfully'
    );
  })
);

router.get(
  '/session',
  optionalAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (req.user) {
      return sendSuccess(res, {
        authenticated: true,
        user: serializeUser(req.user),
        hasRefreshCookie: Boolean(req.cookies?.refreshToken),
      });
    }
    return sendSuccess(res, {
      authenticated: false,
      user: null,
      hasRefreshCookie: Boolean(req.cookies?.refreshToken),
    });
  })
);

router.post(
  '/refresh',
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const bodyToken =
      typeof req.body?.refreshToken === 'string' && req.body.refreshToken.trim()
        ? req.body.refreshToken.trim()
        : null;
    const cookieToken =
      typeof req.cookies?.refreshToken === 'string' && req.cookies.refreshToken.trim()
        ? req.cookies.refreshToken.trim()
        : null;

    const candidates = Array.from(new Set([bodyToken, cookieToken].filter((v): v is string => Boolean(v))));
    if (candidates.length === 0) {
      throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
    }

    let matchedUser: IUser | null = null;
    let matchedTokenIdx = -1;
    let lastDecodedSessionId: string | undefined;
    let lastDecodedUserId: string | undefined;
    let anyDecoded = false;

    for (const candidateToken of candidates) {
      try {
        const decoded = verifyRefreshToken(candidateToken);
        anyDecoded = true;
        lastDecodedUserId = decoded.userId;
        lastDecodedSessionId = decoded.sessionId;

        const candidateUser = await User.findById(decoded.userId);
        if (!candidateUser || candidateUser.accountStatus === 'blocked') {
          clearAuthCookies(res, req);
          throw new AppError('Account unavailable', 401, 'UNAUTHORIZED');
        }

        const candidateHash = hashToken(candidateToken);
        const idx = candidateUser.refreshTokens.findIndex(
          (t) => t.tokenHash === candidateHash && t.expiresAt > new Date()
        );
        if (idx > -1) {
          matchedUser = candidateUser;
          matchedTokenIdx = idx;
          break;
        }
      } catch (err) {
        if (err instanceof AppError) throw err;
      }
    }

    if (!anyDecoded) {
      clearAuthCookies(res, req);
      throw new AppError('Invalid or expired refresh token', 401, 'REFRESH_INVALID');
    }

    if (!matchedUser || matchedTokenIdx === -1) {
      if (lastDecodedUserId && lastDecodedSessionId) {
        await User.updateOne(
          { _id: lastDecodedUserId },
          { $pull: { refreshTokens: { familyId: lastDecodedSessionId } } }
        );
      }
      clearAuthCookies(res, req);
      throw new AppError('Refresh session expired or revoked', 401, 'REFRESH_REVOKED');
    }

    const familyId = matchedUser.refreshTokens[matchedTokenIdx].familyId;
    matchedUser.refreshTokens.splice(matchedTokenIdx, 1);

    const newAccessToken = signAccessToken({ userId: String(matchedUser._id), role: matchedUser.role });
    const newRefreshToken = signRefreshToken({
      userId: String(matchedUser._id),
      role: matchedUser.role,
      sessionId: familyId,
    });

    matchedUser.refreshTokens.push({
      tokenHash: hashToken(newRefreshToken),
      familyId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    });
    await matchedUser.save();

    setAuthCookies(res, newAccessToken, newRefreshToken, req);

    return sendSuccess(
      res,
      {
        user: serializeUser(matchedUser),
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      },
      'Token refreshed'
    );
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const tokens = [
      typeof req.body?.refreshToken === 'string' ? req.body.refreshToken.trim() : null,
      typeof req.cookies?.refreshToken === 'string' ? req.cookies.refreshToken.trim() : null,
    ].filter((val): val is string => Boolean(val));

    if (tokens.length > 0) {
      const hashes = tokens.map(hashToken);
      await User.updateMany(
        { 'refreshTokens.tokenHash': { $in: hashes } },
        { $pull: { refreshTokens: { tokenHash: { $in: hashes } } } }
      );
    }
    clearAuthCookies(res, req);
    return sendSuccess(res, null, 'Logged out successfully');
  })
);

const resolveResetOrigin = (req: Request): string => {
  const originHeader =
    typeof req.headers.origin === 'string' ? req.headers.origin.trim().replace(/\/+$/, '') : '';
  if (
    originHeader &&
    /^https?:\/\//i.test(originHeader) &&
    isAllowedCorsOrigin(originHeader, env.corsOrigins, env.isProd)
  ) {
    return originHeader;
  }
  return env.frontendUrl;
};

const computeRecoveryOtpHash = (email: string, otp: string): string =>
  hashToken(`recovery-otp:${email.toLowerCase().trim()}:${otp}`);

router.post(
  '/forgot-password',
  authRateLimiter,
  validateRequest({ body: forgotSchema }),
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    const user = await User.findOne({ email });

    let devOtpPreview: string | undefined;
    let devResetTokenPreview: string | undefined;

    if (user && user.accountStatus === 'active') {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const recoveryOtp = crypto.randomInt(100000, 1000000).toString();
      const resetOrigin = resolveResetOrigin(req);
      const resetUrl = `${resetOrigin}/reset-password?token=${rawToken}`;

      user.resetPasswordToken = hashToken(rawToken);
      user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
      user.resetPasswordOtpHash = computeRecoveryOtpHash(user.email, recoveryOtp);
      user.resetPasswordOtpExpires = new Date(Date.now() + 15 * 60 * 1000);
      user.resetPasswordOtpAttempts = 0;

      const suppressLiveRecoveryDispatch =
        env.isTest ||
        (!env.isProd &&
          process.env.E2E_HIGH_RATE_LIMIT === 'true' &&
          /@storyart\.gallery$/i.test(user.email));

      if (suppressLiveRecoveryDispatch) {
        await user.save();
        devOtpPreview = recoveryOtp;
        devResetTokenPreview = rawToken;
      } else {
        if (!integrationStatus.emailConfigured) {
          throw new AppError(
            'Password recovery email service is pending SMTP configuration on the server.',
            503,
            'EMAIL_PROVIDER_UNCONFIGURED'
          );
        }

        const recoveryHtml = wrapStoryArtEmail(
          'Reset Your STORY ART Password',
          `<p>Hi ${escapeHtml(user.name)},</p>
           <p>We received a request to reset the password for your STORY ART account (${escapeHtml(user.email)}).</p>
           <p>Enter this 6-digit verification code on the Forgot Password screen (valid for 15 minutes):</p>
           <div style="margin:20px 0;padding:14px 20px;background:#F8F4EC;border:1px solid #E8D8C5;text-align:center;font-size:28px;font-weight:700;letter-spacing:0.35em;color:#183D34;">
             ${recoveryOtp}
           </div>
           <p>Or click the button below to choose a new password directly (valid for 1 hour):</p>`,
          { label: 'Reset Password', url: resetUrl }
        );

        const [, deliveryResult] = await Promise.all([
          user.save(),
          sendEmail({
            to: user.email,
            subject: `${recoveryOtp} is your STORY ART password reset code`,
            html: recoveryHtml,
            text: `Your STORY ART password reset code is ${recoveryOtp} (valid 15 minutes), or open: ${resetUrl}`,
          }),
        ]);

        if (deliveryResult.status === 'failed') {
          throw new AppError(
            `Could not send password reset email: ${deliveryResult.reason || 'delivery failed'}`,
            502,
            'RECOVERY_EMAIL_FAILED'
          );
        }
      }

      const notifTask = dispatchNotification({
        userId: user._id,
        type: 'auth',
        title: 'Password Reset Requested',
        message: 'A password recovery code and reset link were sent to your registered email.',
      }).catch(() => undefined);
      if (env.isTest) {
        await notifTask;
      }
    }

    return sendSuccess(
      res,
      {
        ...(devOtpPreview ? { devOtpPreview } : {}),
        ...(devResetTokenPreview ? { devResetTokenPreview } : {}),
      },
      'If an account exists with this email, a verification code and reset link have been sent.'
    );
  })
);

router.post(
  '/reset-password',
  authRateLimiter,
  validateRequest({ body: resetSchema }),
  asyncHandler(async (req, res) => {
    const { token, email, otp, password } = req.body;
    let user: IUser | null = null;

    if (token) {
      const hashed = hashToken(token);
      user = await User.findOne({
        resetPasswordToken: hashed,
        resetPasswordExpires: { $gt: new Date() },
      });
      if (!user) {
        throw new AppError('Reset link is invalid or has expired', 400, 'INVALID_RESET_TOKEN');
      }
    } else if (email && otp) {
      const candidate = await User.findOne({
        email: email.toLowerCase().trim(),
        resetPasswordOtpExpires: { $gt: new Date() },
      });
      if (!candidate || !candidate.resetPasswordOtpHash) {
        throw new AppError(
          'Password reset code has expired or is invalid. Please request a new code.',
          400,
          'INVALID_RESET_OTP'
        );
      }
      if ((candidate.resetPasswordOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
        candidate.resetPasswordOtpHash = undefined;
        candidate.resetPasswordOtpExpires = undefined;
        await candidate.save();
        throw new AppError(
          'Too many incorrect recovery code attempts. Please request a new code.',
          429,
          'RESET_OTP_LOCKED'
        );
      }
      const submittedHash = computeRecoveryOtpHash(candidate.email, otp);
      const validOtp =
        submittedHash.length === candidate.resetPasswordOtpHash.length &&
        crypto.timingSafeEqual(
          Buffer.from(submittedHash),
          Buffer.from(candidate.resetPasswordOtpHash)
        );
      if (!validOtp) {
        candidate.resetPasswordOtpAttempts = (candidate.resetPasswordOtpAttempts || 0) + 1;
        const remaining = Math.max(0, MAX_OTP_ATTEMPTS - candidate.resetPasswordOtpAttempts);
        if (remaining === 0) {
          candidate.resetPasswordOtpHash = undefined;
          candidate.resetPasswordOtpExpires = undefined;
          await candidate.save();
          throw new AppError(
            'Too many incorrect recovery code attempts. Please request a new code.',
            429,
            'RESET_OTP_LOCKED'
          );
        }
        await candidate.save();
        throw new AppError(
          `Incorrect recovery code. ${remaining} attempt(s) remaining.`,
          400,
          'INVALID_RESET_OTP'
        );
      }
      user = candidate;
    }

    if (!user) {
      throw new AppError('Reset token or verification code is invalid', 400, 'INVALID_RESET_TOKEN');
    }

    user.passwordHash = await hashPassword(password);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.resetPasswordOtpHash = undefined;
    user.resetPasswordOtpExpires = undefined;
    user.resetPasswordOtpAttempts = 0;
    user.refreshTokens = [];
    await user.save();

    await dispatchNotification({
      userId: user._id,
      type: 'auth',
      title: 'Password Updated',
      message: 'Your STORY ART account password was successfully changed.',
    }).catch(() => undefined);

    clearAuthCookies(res, req);

    return sendSuccess(
      res,
      null,
      'Password has been reset successfully. Please sign in with your new password.'
    );
  })
);

router.post(
  '/verify-email',
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const token = String(req.body?.token || req.query?.token || '');
    if (!token) {
      throw new AppError('Verification token is required', 400, 'MISSING_TOKEN');
    }
    const user = await User.findOne({
      emailVerificationToken: hashToken(token),
      emailVerificationExpires: { $gt: new Date() },
    });
    if (!user) {
      throw new AppError('Verification link is invalid or expired', 400, 'INVALID_TOKEN');
    }
    user.emailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();
    return sendSuccess(res, { emailVerified: true }, 'Email verified successfully');
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!req.user) {
      throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    }
    return sendSuccess(res, { user: serializeUser(req.user) });
  })
);

router.patch(
  '/profile',
  authenticate,
  validateRequest({ body: updateProfileSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const user = await User.findById(req.user!._id);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    if (req.body.name) user.name = req.body.name;
    if (req.body.mobile) {
      const normalized = normalizeMobileNumber(req.body.mobile);
      const conflict = await User.findOne({
        _id: { $ne: user._id },
        $or: [
          ...(normalized ? [{ normalizedMobile: normalized }] : []),
          { mobile: req.body.mobile },
        ],
      }).select('_id');
      if (conflict) {
        throw new AppError(
          'This mobile number is already registered with another account.',
          409,
          'MOBILE_EXISTS'
        );
      }
      if (normalized && normalized !== user.normalizedMobile) {
        user.mobileVerified = false;
      }
      user.mobile = req.body.mobile;
      user.normalizedMobile = normalized;
    }
    await user.save();

    return sendSuccess(res, { user: serializeUser(user) }, 'Profile updated');
  })
);

router.post(
  '/change-password',
  authenticate,
  validateRequest({ body: changePasswordSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const user = await User.findById(req.user!._id);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    const { valid: matches } = await verifyPassword(req.body.currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect', 400, 'WRONG_PASSWORD');
    }

    user.passwordHash = await hashPassword(req.body.newPassword);
    user.refreshTokens = [];
    await user.save();

    return sendSuccess(res, null, 'Password updated successfully');
  })
);

export default router;
