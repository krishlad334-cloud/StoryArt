'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';

function ForgotPasswordFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromAdmin = searchParams.get('from') === 'admin';
  const signInHref = fromAdmin ? '/admin/login' : '/login';

  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const sendRecoveryRequest = async () => {
    setLoading(true);
    setError('');
    try {
      await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      setStep('verify');
      setCooldown(30);
      pushToast({
        title: 'Recovery email sent',
        description: `Check ${email.trim().toLowerCase()} for your 6-digit code or reset link.`,
        variant: 'success',
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to send password reset code right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    await sendRecoveryRequest();
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError('Please enter the 6-digit recovery code sent to your email.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setLoading(true);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: cleanOtp,
          password: newPassword,
          confirmPassword,
        }),
      });
      pushToast({
        title: 'Password updated successfully',
        description: 'You can now sign in with your new password.',
        variant: 'success',
      });
      router.replace(`${signInHref}?reset=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify code and update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-3.5 py-8 sm:px-4 sm:py-12">
      <div className="w-full max-w-md rounded-[4px] border border-border bg-white p-5 shadow-elevated sm:p-9">
        <div className="text-center">
          <Link href="/" className="inline-block">
            <StoryArtLogo />
          </Link>
          <h1 className="mt-5 font-serif text-3xl font-medium text-brown">
            {step === 'request' ? 'Reset Password' : 'Enter Recovery Code'}
          </h1>
          <p className="mt-1.5 text-xs text-brown-muted sm:text-sm">
            {step === 'request'
              ? 'Enter your registered email address to receive a 6-digit verification code and reset link.'
              : `We sent a 6-digit verification code and reset link to ${email.trim().toLowerCase()}.`}
          </p>
        </div>

        {step === 'request' ? (
          <form onSubmit={handleRequestSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="forgot-email" className="mb-1 block text-xs font-medium text-brown">
                Registered Email Address *
              </label>
              <Input
                id="forgot-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            {error && (
              <p className="rounded-[3px] bg-[#F8E4E4] px-3 py-2 text-xs text-[#8E3535]">
                {error}
              </p>
            )}

            <Button type="submit" disabled={loading} size="lg" className="w-full">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              {loading ? 'Sending Verification Code...' : 'Send Reset Code & Link'}
            </Button>

            <Link
              href={signInHref}
              className="flex items-center justify-center gap-1.5 text-xs font-medium text-brown-muted hover:text-brown"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {fromAdmin ? 'Return to Admin Sign In' : 'Return to Sign In'}
            </Link>
          </form>
        ) : (
          <form onSubmit={handleResetSubmit} className="mt-6 space-y-4">
            <div className="flex items-center justify-between rounded-[3px] border border-sage/50 bg-sage/15 px-3.5 py-2.5 text-xs text-brown">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-terracotta" />
                <span className="truncate">Check your email inbox (or spam)</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setOtp('');
                  setStep('request');
                }}
                className="shrink-0 font-semibold text-terracotta underline"
              >
                Change
              </button>
            </div>

            <div>
              <label htmlFor="recovery-otp" className="mb-1 block text-xs font-medium text-brown">
                6-Digit Recovery Code *
              </label>
              <Input
                id="recovery-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="font-mono text-base font-semibold tracking-[0.3em]"
              />
            </div>

            <div>
              <label htmlFor="forgot-new-password" className="mb-1 block text-xs font-medium text-brown">
                New Password (min 8 characters) *
              </label>
              <div className="relative">
                <Input
                  id="forgot-new-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-brown-muted hover:text-brown"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="forgot-confirm-password"
                className="mb-1 block text-xs font-medium text-brown"
              >
                Confirm New Password *
              </label>
              <Input
                id="forgot-confirm-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
              />
              <div className="mt-1.5 flex flex-wrap gap-3 text-[11px]">
                <span className={newPassword.length >= 8 ? 'font-medium text-terracotta' : 'text-brown-muted'}>
                  ✓ At least 8 characters
                </span>
                <span
                  className={
                    confirmPassword && newPassword === confirmPassword
                      ? 'font-medium text-terracotta'
                      : 'text-brown-muted'
                  }
                >
                  ✓ Passwords match
                </span>
              </div>
            </div>

            {error && (
              <p className="rounded-[3px] bg-[#F8E4E4] px-3 py-2 text-xs text-[#8E3535]">
                {error}
              </p>
            )}

            <Button type="submit" disabled={loading} size="lg" className="w-full">
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LockKeyhole className="h-4 w-4" />
              )}
              {loading ? 'Updating Password...' : 'Reset Password'}
              <ArrowRight className="h-4 w-4" />
            </Button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <Link href={signInHref} className="text-brown-muted underline hover:text-brown">
                {fromAdmin ? 'Back to Admin Sign In' : 'Back to Sign In'}
              </Link>
              <button
                type="button"
                disabled={loading || cooldown > 0}
                onClick={() => void sendRecoveryRequest()}
                className="inline-flex items-center gap-1 font-semibold text-brown disabled:text-brown-soft"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <StoryArtLoader
          fullScreen
          label="Opening Password Recovery..."
          sublabel="Loading account reset options"
        />
      }
    >
      <ForgotPasswordFlow />
    </Suspense>
  );
}
