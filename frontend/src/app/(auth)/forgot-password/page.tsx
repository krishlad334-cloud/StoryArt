'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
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
import { apiFetch, getApiBaseUrl } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';

function ForgotPasswordFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromAdmin = searchParams.get('from') === 'admin';
  const signInHref = fromAdmin ? '/admin/login' : '/login';

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [otpSentTo, setOtpSentTo] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [submittingReset, setSubmittingReset] = useState(false);
  const [error, setError] = useState('');
  const otpInputRef = useRef<HTMLInputElement | null>(null);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    void fetch(`${getApiBaseUrl()}/health`, { method: 'GET', keepalive: true }).catch(
      () => undefined
    );
    void fetch('/api/smtp-transport?warm=1', { method: 'GET', keepalive: true }).catch(
      () => undefined
    );
    router.prefetch(signInHref);
  }, [router, signInHref]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const sendRecoveryRequest = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid registered email address first.');
      return;
    }

    setSendingOtp(true);
    setError('');
    try {
      await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail }),
      });
      setOtpSentTo(cleanEmail);
      setCooldown(30);
      pushToast({
        title: 'Recovery OTP sent',
        description: `Check ${cleanEmail} for your 6-digit verification code or reset link.`,
        variant: 'success',
      });
      window.requestAnimationFrame(() => {
        otpInputRef.current?.focus();
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to send password reset code right now.'
      );
    } finally {
      setSendingOtp(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid registered email address.');
      return;
    }

    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError('Please enter the 6-digit OTP sent to your email.');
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

    setSubmittingReset(true);
    let navigating = false;
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: cleanEmail,
          otp: cleanOtp,
          password: newPassword,
          confirmPassword,
        }),
      });
      navigating = true;
      pushToast({
        title: 'Password updated successfully',
        description: 'You can now sign in with your new password.',
        variant: 'success',
      });
      router.replace(`${signInHref}?reset=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify OTP and update password.');
    } finally {
      if (!navigating) {
        setSubmittingReset(false);
      }
    }
  };

  const emailMatchesSent = Boolean(otpSentTo && otpSentTo === email.trim().toLowerCase());

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-3.5 py-8 sm:px-4 sm:py-12">
      <div className="w-full max-w-lg rounded-[4px] border border-border bg-white p-5 shadow-elevated sm:p-9">
        <div className="text-center">
          <Link href="/" className="inline-block">
            <StoryArtLogo />
          </Link>
          <h1 className="mt-5 font-serif text-3xl font-medium text-brown">Reset Password</h1>
          <p className="mt-1.5 text-xs text-brown-muted sm:text-sm">
            Enter your email to get an OTP, verify your code, and set a new password in one step.
          </p>
        </div>

        <form onSubmit={handleResetSubmit} className="mt-6 space-y-4">
          {/* Row 1: Email + Send OTP */}
          <div className="rounded-[3px] border border-border bg-[#FBF9F4] p-3.5 sm:p-4">
            <label
              htmlFor="forgot-email"
              className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-brown"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brown text-[11px] font-bold text-white">
                1
              </span>
              Registered Email *
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                id="forgot-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-w-0 bg-white sm:flex-1"
              />
              <Button
                type="button"
                variant="outline"
                disabled={sendingOtp || cooldown > 0 || !email.trim()}
                onClick={() => void sendRecoveryRequest()}
                className="h-11 w-full shrink-0 border-brown/40 bg-white px-4 text-xs font-semibold sm:w-auto"
              >
                {sendingOtp ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : emailMatchesSent ? (
                  <RefreshCw className="h-3.5 w-3.5" />
                ) : (
                  <Mail className="h-3.5 w-3.5" />
                )}
                {sendingOtp
                  ? 'Sending...'
                  : cooldown > 0
                    ? `Resend (${cooldown}s)`
                    : emailMatchesSent
                      ? 'Resend OTP'
                      : 'Send OTP'}
              </Button>
            </div>
            {emailMatchesSent && (
              <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-terracotta">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>6-digit OTP sent to {otpSentTo} (valid for 15 minutes).</span>
              </p>
            )}
          </div>

          {/* Row 2: 6-Digit Email OTP */}
          <div className="rounded-[3px] border border-border bg-[#FBF9F4] p-3.5 sm:p-4">
            <label
              htmlFor="recovery-otp"
              className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-brown"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brown text-[11px] font-bold text-white">
                2
              </span>
              Email OTP Code *
            </label>
            <Input
              ref={otpInputRef}
              id="recovery-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Enter 6-digit OTP"
              className="bg-white font-mono text-base font-semibold tracking-[0.3em]"
            />
          </div>

          {/* Row 3: New Password + Confirm Password */}
          <div className="rounded-[3px] border border-border bg-[#FBF9F4] p-3.5 sm:p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-brown">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brown text-[11px] font-bold text-white">
                  3
                </span>
                Set New Password *
              </span>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-brown-muted hover:text-brown"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showPassword ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="forgot-new-password" className="mb-1 block text-xs font-medium text-brown">
                  New Password *
                </label>
                <Input
                  id="forgot-new-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="forgot-confirm-password"
                  className="mb-1 block text-xs font-medium text-brown"
                >
                  Confirm Password *
                </label>
                <Input
                  id="forgot-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="bg-white"
                />
              </div>
            </div>

            <div className="mt-2 flex flex-wrap gap-3 text-[11px]">
              <span
                className={newPassword.length >= 8 ? 'font-medium text-terracotta' : 'text-brown-muted'}
              >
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
            <p className="rounded-[3px] bg-[#F8E4E4] px-3 py-2 text-xs text-[#8E3535]">{error}</p>
          )}

          <Button type="submit" disabled={submittingReset || sendingOtp} size="lg" className="w-full">
            {submittingReset ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LockKeyhole className="h-4 w-4" />
            )}
            {submittingReset ? 'Updating Password...' : 'Reset Password'}
            <ArrowRight className="h-4 w-4" />
          </Button>

          <Link
            href={signInHref}
            className="flex items-center justify-center gap-1.5 pt-1 text-xs font-medium text-brown-muted hover:text-brown"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {fromAdmin ? 'Return to Admin Sign In' : 'Return to Sign In'}
          </Link>
        </form>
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
