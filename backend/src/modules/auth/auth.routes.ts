import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { authenticate, AuthenticatedRequest } from '../../middlewares/auth';
import { authRateLimiter } from '../../middlewares/rateLimiter';
import { validateRequest } from '../../middlewares/validateRequest';
import { User } from '../../models/User';
import { dispatchNotification } from '../../services/notificationService';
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

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  mobile: z.string().trim().min(8).max(20),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

const forgotSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

const resetSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(8).max(128),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  mobile: z.string().trim().min(8).max(20).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

const serializeUser = (user: {
  _id: unknown;
  name: string;
  email: string;
  mobile: string;
  role: string;
  accountStatus: string;
  emailVerified: boolean;
  createdAt: Date;
}) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  mobile: user.mobile,
  role: user.role,
  permissions: getRolePermissions(user.role),
  accountStatus: user.accountStatus,
  emailVerified: user.emailVerified,
  createdAt: user.createdAt,
});

router.post(
  '/register',
  authRateLimiter,
  validateRequest({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const { name, email, mobile, password } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
    const verificationToken = crypto.randomBytes(24).toString('hex');

    const user = await User.create({
      name,
      email,
      mobile,
      passwordHash,
      role: 'customer',
      emailVerified: false,
      emailVerificationToken: hashToken(verificationToken),
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const familyId = crypto.randomUUID();
    const accessToken = signAccessToken({ userId: String(user._id), role: user.role });
    const refreshToken = signRefreshToken({ userId: String(user._id), role: user.role, sessionId: familyId });

    user.refreshTokens.push({
      tokenHash: hashToken(refreshToken),
      familyId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    });
    user.lastLoginAt = new Date();
    await user.save();

    setAuthCookies(res, accessToken, refreshToken);

    await dispatchNotification({
      userId: user._id,
      type: 'auth',
      title: 'Welcome to STORY ART',
      message: 'Your collector account is ready. Explore curated frames, custom framing, and our Seven Days Live Auction.',
      link: '/shop',
      emailTo: user.email,
      emailSubject: 'Welcome to STORY ART — Every Frame Tells a Story',
      emailBodyHtml: `<p>Welcome, ${user.name}.</p><p>Thank you for joining STORY ART. Verify your email or begin exploring our curated collections.</p>`,
      ctaLabel: 'Verify Email & Explore',
      ctaUrl: `${env.frontendUrl}/login?verify=${verificationToken}`,
    });

    return sendSuccess(
      res,
      {
        user: serializeUser(user),
        accessToken,
      },
      'Account registered successfully',
      201
    );
  })
);

router.post(
  '/login',
  authRateLimiter,
  validateRequest({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email });

    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    if (user.accountStatus === 'blocked') {
      throw new AppError('Your account has been suspended. Please contact support.', 403, 'ACCOUNT_BLOCKED');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const familyId = crypto.randomUUID();
    const accessToken = signAccessToken({ userId: String(user._id), role: user.role });
    const refreshToken = signRefreshToken({ userId: String(user._id), role: user.role, sessionId: familyId });

    const now = new Date();
    const newEntry = {
      tokenHash: hashToken(refreshToken),
      familyId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: now,
    };

    await User.findByIdAndUpdate(user._id, {
      $set: { lastLoginAt: now },
      $push: { refreshTokens: { $each: [newEntry], $slice: -10 } },
    });

    setAuthCookies(res, accessToken, refreshToken);

    return sendSuccess(res, {
      user: serializeUser(user),
      accessToken,
    }, 'Signed in successfully');
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!incomingToken) {
      throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(incomingToken);
    } catch {
      clearAuthCookies(res);
      throw new AppError('Invalid or expired refresh token', 401, 'REFRESH_INVALID');
    }

    const incomingHash = hashToken(incomingToken);
    const user = await User.findById(decoded.userId);
    if (!user || user.accountStatus === 'blocked') {
      clearAuthCookies(res);
      throw new AppError('Account unavailable', 401, 'UNAUTHORIZED');
    }

    const tokenIdx = user.refreshTokens.findIndex(
      (t) => t.tokenHash === incomingHash && t.expiresAt > new Date()
    );

    if (tokenIdx === -1) {
      // Possible token reuse: revoke that family
      if (decoded.sessionId) {
        user.refreshTokens = user.refreshTokens.filter((t) => t.familyId !== decoded.sessionId);
        await user.save();
      }
      clearAuthCookies(res);
      throw new AppError('Refresh session expired or revoked', 401, 'REFRESH_REVOKED');
    }

    const familyId = user.refreshTokens[tokenIdx].familyId;
    user.refreshTokens.splice(tokenIdx, 1);

    const newAccessToken = signAccessToken({ userId: String(user._id), role: user.role });
    const newRefreshToken = signRefreshToken({ userId: String(user._id), role: user.role, sessionId: familyId });

    user.refreshTokens.push({
      tokenHash: hashToken(newRefreshToken),
      familyId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    });
    await user.save();

    setAuthCookies(res, newAccessToken, newRefreshToken);

    return sendSuccess(res, {
      user: serializeUser(user),
      accessToken: newAccessToken,
    }, 'Token refreshed');
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const incomingToken = req.cookies?.refreshToken;
    if (incomingToken) {
      const tokenHash = hashToken(incomingToken);
      await User.updateOne(
        { 'refreshTokens.tokenHash': tokenHash },
        { $pull: { refreshTokens: { tokenHash } } }
      );
    }
    clearAuthCookies(res);
    return sendSuccess(res, null, 'Logged out successfully');
  })
);

router.post(
  '/forgot-password',
  authRateLimiter,
  validateRequest({ body: forgotSchema }),
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    const user = await User.findOne({ email });

    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      user.resetPasswordToken = hashToken(rawToken);
      user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();

      await dispatchNotification({
        userId: user._id,
        type: 'auth',
        title: 'Password Reset Requested',
        message: 'A password reset link has been sent to your email address.',
        emailTo: user.email,
        emailSubject: 'Reset Your STORY ART Password',
        emailBodyHtml: `<p>Hi ${user.name},</p><p>Use the button below to reset your password within 1 hour.</p>`,
        ctaLabel: 'Reset Password',
        ctaUrl: `${env.frontendUrl}/reset-password?token=${rawToken}`,
      });
    }

    return sendSuccess(
      res,
      null,
      'If an account exists with this email, a password reset link has been dispatched.'
    );
  })
);

router.post(
  '/reset-password',
  authRateLimiter,
  validateRequest({ body: resetSchema }),
  asyncHandler(async (req, res) => {
    const { token, password } = req.body;
    const hashed = hashToken(token);

    const user = await User.findOne({
      resetPasswordToken: hashed,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      throw new AppError('Reset token is invalid or has expired', 400, 'INVALID_RESET_TOKEN');
    }

    user.passwordHash = await bcrypt.hash(password, env.bcryptRounds);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.refreshTokens = [];
    await user.save();

    clearAuthCookies(res);

    return sendSuccess(res, null, 'Password has been reset successfully. Please sign in.');
  })
);

router.post(
  '/verify-email',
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
    if (req.body.mobile) user.mobile = req.body.mobile;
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

    const matches = await bcrypt.compare(req.body.currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect', 400, 'WRONG_PASSWORD');
    }

    user.passwordHash = await bcrypt.hash(req.body.newPassword, env.bcryptRounds);
    user.refreshTokens = [];
    await user.save();

    return sendSuccess(res, null, 'Password updated successfully');
  })
);

export default router;
