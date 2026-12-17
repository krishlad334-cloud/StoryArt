import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  mobile: z.string().trim().min(8).max(20),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  loginId: z.string().trim().min(1).max(254).toLowerCase().optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  password: z.string().min(1),
}).refine((data) => Boolean(data.loginId || data.email), {
  path: ['loginId'],
  message: 'A login ID or email address is required',
});

export const forgotSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const resetSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(8).max(128),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  mobile: z.string().trim().min(8).max(20).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});
