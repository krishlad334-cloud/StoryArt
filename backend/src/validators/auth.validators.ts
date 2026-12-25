import { z } from 'zod';
import { isValidMobileNumber } from '../utils/phone';

const mobileField = z
  .string()
  .trim()
  .min(8, 'Enter a valid mobile number')
  .max(20, 'Mobile number is too long')
  .refine((val) => isValidMobileNumber(val), {
    message: 'Enter a valid 10–15 digit mobile number',
  });

export const checkRegistrationSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  mobile: mobileField,
});

export const sendRegistrationOtpSchema = checkRegistrationSchema.extend({
  channel: z.enum(['email', 'mobile']),
  action: z.enum(['send', 'resend']).default('send'),
});

export const verifyRegistrationOtpSchema = z.object({
  verificationId: z.string().trim().min(12),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification OTP code'),
});

export const completeRegistrationSchema = z
  .object({
    verificationId: z.string().trim().min(12),
    completionToken: z.string().trim().min(16),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(8).max(128).optional(),
  })
  .refine(
    (data) => data.confirmPassword === undefined || data.password === data.confirmPassword,
    {
      path: ['confirmPassword'],
      message: 'Passwords do not match',
    }
  );

export const registerSchema = z.object({
  verificationId: z.string().trim().min(12).optional(),
  completionToken: z.string().trim().min(16).optional(),
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  mobile: mobileField.optional(),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128).optional(),
});

export const loginSchema = z
  .object({
    loginId: z.string().trim().min(1).max(254).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    mobile: z.string().trim().min(8).max(20).optional(),
    password: z.string().min(1),
  })
  .refine((data) => Boolean(data.loginId || data.email || data.mobile), {
    path: ['loginId'],
    message: 'Enter your email address, mobile number, or login ID',
  });

export const forgotSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const resetSchema = z
  .object({
    token: z.string().trim().min(10).optional(),
    email: z.string().trim().email('Enter a valid email address').toLowerCase().optional(),
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Enter the 6-digit recovery code')
      .optional(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(8).max(128).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.token && !(data.email && data.otp)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['otp'],
        message: 'Enter the 6-digit recovery OTP or use your password reset link',
      });
    }
    if (data.confirmPassword !== undefined && data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Passwords do not match',
      });
    }
  });

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  mobile: mobileField.optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});
