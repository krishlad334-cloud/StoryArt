'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { Button, Input } from '@/components/ui/primitives';
import { apiFetch, setStoredAuthTokens } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { User } from '@/types';

type RegisterStep = 'details' | 'channel' | 'verify' | 'password';
type OtpChannel = 'email' | 'mobile';

interface ChannelStatus {
  emailConfigured: boolean;
  smsConfigured: boolean;
  emailAvailable: boolean;
  smsAvailable: boolean;
  isProduction: boolean;
}

const STEP_LABELS = [
  { id: 1, title: 'Details' },
  { id: 2, title: 'Verify OTP' },
  { id: 3, title: 'Password' },
];

function RegisterFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect') || '/account/profile';

  const [step, setStep] = useState<RegisterStep>('details');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [channel, setChannel] = useState<OtpChannel>('email');

  const [maskedEmail, setMaskedEmail] = useState('');
  const [maskedMobile, setMaskedMobile] = useState('');
  const [channels, setChannels] = useState<ChannelStatus>({
    emailConfigured: true,
    smsConfigured: false,
    emailAvailable: true,
    smsAvailable: true,
    isProduction: false,
  });

  const [verificationId, setVerificationId] = useState('');
  const [maskedTarget, setMaskedTarget] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [expiresCountdown, setExpiresCountdown] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [completionToken, setCompletionToken] = useState('');
  const [verifiedChannel, setVerifiedChannel] = useState<OtpChannel>('email');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);
  const sendingOtpRef = useRef(false);
  const setUser = useStoryArtStore((s) => s.setUser);
  const mergeGuestCart = useStoryArtStore((s) => s.mergeGuestCart);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    apiFetch<ChannelStatus>('/auth/register/channels')
      .then((res) => {
        if (res.data) {
          setChannels(res.data);
          if (!res.data.smsAvailable) {
            setChannel('email');
          }
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (step !== 'verify') return;
    const raf = window.requestAnimationFrame(() => {
      if (!digitRefs.current.some((el) => el === document.activeElement)) {
        digitRefs.current[0]?.focus();
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [step]);

  useEffect(() => {
    if (expiresCountdown <= 0 && resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setExpiresCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [expiresCountdown, resendCooldown]);

  const activeStageNumber =
    step === 'details' ? 1 : step === 'channel' || step === 'verify' ? 2 : 3;

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleStep1Check = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{
        available: boolean;
        maskedEmail: string;
        maskedMobile: string;
        channels: ChannelStatus;
      }>('/auth/register/check', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          mobile: mobile.trim(),
        }),
      });
      setMaskedEmail(res.data.maskedEmail);
      setMaskedMobile(res.data.maskedMobile);
      setChannels(res.data.channels);
      if (!res.data.channels.smsAvailable) {
        setChannel('email');
      }
      setStep('channel');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to validate registration details');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (
    chosenChannel: OtpChannel = channel,
    action: 'send' | 'resend' = 'send'
  ) => {
    if (sendingOtpRef.current) return;
    if (chosenChannel === 'email' && channels.isProduction && !channels.emailAvailable) {
      setError(
        'Email verification service is pending server configuration. Set EMAIL_PROVIDER=smtp, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM in your Render backend Environment Variables.'
      );
      return;
    }
    if (chosenChannel === 'mobile' && !channels.smsAvailable) {
      setError(
        'Mobile SMS OTP service is currently pending gateway setup. Please select Verify via Email Address to receive your OTP — your mobile number is saved and works for sign-in.'
      );
      return;
    }
    sendingOtpRef.current = true;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{
        verificationId: string;
        channel: OtpChannel;
        maskedTarget: string;
        expiresInSeconds: number;
        resendCooldownSeconds?: number;
        alreadySent?: boolean;
        deliveryStatus: 'sent' | 'pending_provider';
        channels?: ChannelStatus;
      }>('/auth/register/send-otp', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          mobile: mobile.trim(),
          channel: chosenChannel,
          action,
        }),
      });

      setChannel(res.data.channel);
      setVerificationId(res.data.verificationId);
      setMaskedTarget(res.data.maskedTarget);
      if (res.data.channels) setChannels(res.data.channels);
      setExpiresCountdown(res.data.expiresInSeconds);
      setStep('verify');

      if (res.data.alreadySent) {
        setResendCooldown(res.data.resendCooldownSeconds ?? 0);
        pushToast({
          title: `OTP already sent to ${res.data.maskedTarget}`,
          description: 'Enter your current code or click Resend OTP if you want a new one.',
          variant: 'default',
        });
      } else {
        setOtpDigits(['', '', '', '', '', '']);
        setResendCooldown(30);
        pushToast({
          title: `Verification OTP sent to ${res.data.maskedTarget}`,
          variant: 'success',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification OTP');
    } finally {
      sendingOtpRef.current = false;
      setLoading(false);
    }
  };

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i += 1) {
          next[i] = pasted[i] ?? next[i];
        }
        return next;
      });
      const focusTarget = Math.min(5, pasted.length - 1);
      digitRefs.current[focusTarget]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < 5) {
      digitRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      digitRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      digitRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      digitRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedDigits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pastedDigits) return;
    e.preventDefault();
    const arr = pastedDigits.split('');
    setOtpDigits([
      arr[0] || '',
      arr[1] || '',
      arr[2] || '',
      arr[3] || '',
      arr[4] || '',
      arr[5] || '',
    ]);
    digitRefs.current[Math.min(5, arr.length - 1)]?.focus();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (!/^\d{6}$/.test(code)) {
      setError('Please enter all 6 digits of your verification OTP.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{
        verified: boolean;
        verificationId: string;
        completionToken: string;
        channel: OtpChannel;
      }>('/auth/register/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ verificationId, otp: code }),
      });

      setCompletionToken(res.data.completionToken);
      setVerifiedChannel(res.data.channel);
      setStep('password');
      pushToast({ title: 'OTP verified! Please set your password.', variant: 'success' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter carefully.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ user: User; accessToken?: string; refreshToken?: string }>(
        '/auth/register/complete',
        {
          method: 'POST',
          body: JSON.stringify({
            verificationId,
            completionToken,
            password,
            confirmPassword,
          }),
        }
      );

      if (res.data.accessToken || res.data.refreshToken) {
        setStoredAuthTokens(res.data.accessToken, res.data.refreshToken);
      }
      setUser(res.data.user);
      await mergeGuestCart();
      pushToast({
        title: 'Collector account verified & created!',
        description: 'You can now sign in with your email address or mobile number.',
        variant: 'success',
      });
      router.push(redirect.startsWith('/') ? redirect : '/account/profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration could not be completed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-3.5 py-8 sm:px-4 sm:py-12">
      <div className="w-full max-w-md rounded-[4px] border border-border bg-white p-5 shadow-elevated sm:p-9">
        <div className="text-center">
          <Link href="/" className="inline-block">
            <StoryArtLogo compact />
          </Link>
          <h1 className="mt-5 font-serif text-2xl font-medium text-brown sm:text-3xl">
            Create Collector Account
          </h1>
          <p className="mt-1 text-xs text-brown-muted sm:text-sm">
            Verify your identity via OTP, set your password, and start collecting canvas art.
          </p>
        </div>

        {/* Visual 3-Stage Stepper */}
        <div className="mt-6 flex items-center justify-between gap-2 border-y border-border/70 py-3">
          {STEP_LABELS.map((item, idx) => {
            const done = activeStageNumber > item.id;
            const current = activeStageNumber === item.id;
            return (
              <React.Fragment key={item.id}>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors',
                      done
                        ? 'bg-terracotta text-white'
                        : current
                        ? 'bg-brown text-ivory'
                        : 'bg-champagne text-brown-muted'
                    )}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : item.id}
                  </span>
                  <span
                    className={cn(
                      'truncate text-[11px] font-medium',
                      current ? 'text-brown font-semibold' : 'text-brown-muted'
                    )}
                  >
                    {item.title}
                  </span>
                </div>
                {idx < STEP_LABELS.length - 1 && (
                  <div
                    className={cn(
                      'h-px flex-1',
                      activeStageNumber > item.id ? 'bg-terracotta' : 'bg-border'
                    )}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* STEP 1: Name, Email & Mobile Number */}
        {step === 'details' && (
          <form onSubmit={handleStep1Check} className="mt-5 space-y-4">
            <div>
              <label htmlFor="reg-name" className="mb-1 block text-xs font-medium text-brown">
                Full Name *
              </label>
              <Input
                id="reg-name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Meera Nair"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1 block text-xs font-medium text-brown">
                Email Address *
              </label>
              <Input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="meera@example.com"
              />
            </div>

            <div>
              <label htmlFor="reg-mobile" className="mb-1 block text-xs font-medium text-brown">
                Mobile Number *
              </label>
              <Input
                id="reg-mobile"
                type="tel"
                required
                minLength={8}
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="+91 98XXXXXXXX"
              />
              <p className="mt-1 text-[11px] text-brown-muted">
                You will be able to sign in with either this email or mobile number.
              </p>
            </div>

            {error && (
              <p className="rounded-[3px] bg-[#F8E4E4] px-3 py-2 text-xs text-[#8E3535]">
                {error}
              </p>
            )}

            <Button type="submit" disabled={loading} size="lg" className="w-full">
              {loading ? 'Checking Details...' : 'Continue to Verification'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        )}

        {/* STEP 2: Choose OTP Channel (Email vs Mobile Number) */}
        {step === 'channel' && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between rounded-[3px] border border-border bg-ivory/60 px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-brown truncate">{name}</p>
                <p className="truncate text-[11px] text-brown-muted">
                  {maskedEmail} · {maskedMobile}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('details');
                }}
                className="shrink-0 font-semibold text-terracotta underline"
              >
                Edit
              </button>
            </div>

            <div>
              <p className="mb-2.5 text-xs font-semibold text-brown">
                Choose where to receive your 6-digit verification OTP:
              </p>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setChannel('email');
                    setError('');
                  }}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-[4px] border p-3.5 text-left transition-all',
                    channel === 'email'
                      ? 'border-brown bg-champagne/35 ring-1 ring-brown/20'
                      : 'border-border bg-white hover:border-brown/45'
                  )}
                >
                  <div
                    className={cn(
                      'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                      channel === 'email' ? 'bg-brown text-ivory' : 'bg-ivory text-brown'
                    )}
                  >
                    <Mail className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-brown sm:text-sm">
                        Verify via Email Address
                      </span>
                      <span className="rounded-[2px] bg-sage/25 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brown-deep">
                        {channels.emailConfigured
                          ? 'Recommended · Instant'
                          : channels.isProduction
                          ? 'Setup Pending'
                          : 'Recommended'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-brown-muted truncate">
                      Send verification OTP to {maskedEmail}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setChannel('mobile');
                    if (!channels.smsAvailable) {
                      setError(
                        'Mobile SMS OTP service is currently pending gateway setup. Please select Verify via Email Address to receive your 6-digit OTP.'
                      );
                    } else {
                      setError('');
                    }
                  }}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-[4px] border p-3.5 text-left transition-all',
                    channel === 'mobile'
                      ? 'border-brown bg-champagne/35 ring-1 ring-brown/20'
                      : 'border-border bg-white hover:border-brown/45'
                  )}
                >
                  <div
                    className={cn(
                      'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                      channel === 'mobile' ? 'bg-brown text-ivory' : 'bg-ivory text-brown'
                    )}
                  >
                    <Smartphone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-brown sm:text-sm">
                        Verify via Mobile Number
                      </span>
                      <span
                        className={cn(
                          'rounded-[2px] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
                          channels.smsConfigured
                            ? 'bg-sage/25 text-brown-deep'
                            : 'bg-champagne text-brown-muted'
                        )}
                      >
                        {channels.smsConfigured
                          ? 'SMS Ready'
                          : channels.smsAvailable
                          ? 'SMS OTP'
                          : 'SMS Gateway Pending'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-brown-muted">
                      {channels.smsAvailable
                        ? `Send 6-digit SMS code to ${maskedMobile}`
                        : `Mobile number ${maskedMobile} works for sign-in; SMS OTP requires Twilio/Fast2SMS configuration — use Email OTP above for now.`}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {channels.isProduction && !channels.emailAvailable && (
              <div className="rounded-[3px] border border-terracotta/50 bg-champagne/55 px-3 py-2 text-xs text-brown">
                Live email OTP requires <code className="font-mono text-[11px]">EMAIL_PROVIDER=smtp</code>,{' '}
                <code className="font-mono text-[11px]">SMTP_HOST</code>,{' '}
                <code className="font-mono text-[11px]">SMTP_PORT</code>,{' '}
                <code className="font-mono text-[11px]">SMTP_USER</code>,{' '}
                <code className="font-mono text-[11px]">SMTP_PASS</code>, and{' '}
                <code className="font-mono text-[11px]">EMAIL_FROM</code> in your backend server Environment Variables.
              </div>
            )}

            {error && (
              <p className="rounded-[3px] bg-[#F8E4E4] px-3 py-2 text-xs text-[#8E3535]">
                {error}
              </p>
            )}

            <div className="flex gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setError('');
                  setStep('details');
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <Button
                type="button"
                disabled={loading}
                onClick={() => void handleSendOtp(channel, 'send')}
                className="flex-1 whitespace-nowrap px-3 sm:px-6"
              >
                {loading ? 'Sending OTP...' : 'Send OTP'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* STEP 3: Enter 6-Digit OTP */}
        {step === 'verify' && (
          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
            <div className="rounded-[3px] border border-border bg-ivory/60 p-3.5 text-center text-xs">
              <p className="font-medium text-brown">
                Enter the 6-digit OTP sent to{' '}
                <span className="font-semibold">{maskedTarget}</span>
              </p>
              <p className="mt-1 text-[11px] text-brown-muted">
                {expiresCountdown > 0
                  ? `Expires in ${formatTimer(expiresCountdown)}`
                  : 'Code expired — please request a new OTP'}
              </p>
            </div>

            <div className="flex justify-center gap-1.5 sm:gap-2.5">
              {otpDigits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    digitRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? 'one-time-code' : 'off'}
                  maxLength={6}
                  aria-label={`OTP digit ${index + 1}`}
                  value={digit}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(index, e)}
                  onPaste={handleOtpPaste}
                  className="h-12 w-10 rounded-[3px] border border-border bg-white text-center font-mono text-lg font-bold text-brown transition-colors focus:border-brown focus:outline-none focus:ring-1 focus:ring-brown/25 sm:h-12 sm:w-11"
                />
              ))}
            </div>

            {error && (
              <p className="rounded-[3px] bg-[#F8E4E4] px-3 py-2 text-xs text-[#8E3535]">
                {error}
              </p>
            )}

            <Button type="submit" disabled={loading} size="lg" className="w-full">
              <ShieldCheck className="h-4 w-4" />
              {loading ? 'Verifying OTP...' : 'Verify OTP & Continue'}
            </Button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('channel');
                }}
                className="text-brown-muted underline hover:text-brown"
              >
                Switch Email / Mobile
              </button>

              <button
                type="button"
                disabled={loading || resendCooldown > 0}
                onClick={() => void handleSendOtp(channel, 'resend')}
                className="inline-flex items-center gap-1 font-semibold text-brown disabled:text-brown-soft"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}

        {/* STEP 4: Set Password After Verification */}
        {step === 'password' && (
          <form onSubmit={handleCompleteRegistration} className="mt-5 space-y-4">
            <div className="flex items-center gap-2.5 rounded-[3px] border border-sage/50 bg-sage/20 px-3.5 py-2.5 text-xs text-brown">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-terracotta" />
              <div>
                <p className="font-semibold">
                  {verifiedChannel === 'email' ? 'Email Verified' : 'Mobile Number Verified'}
                </p>
                <p className="text-[11px] text-brown-muted">
                  Set your password below to activate your account.
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="reg-password" className="mb-1 block text-xs font-medium text-brown">
                Create Password (min 8 characters) *
              </label>
              <div className="relative">
                <Input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
                htmlFor="reg-confirm-password"
                className="mb-1 block text-xs font-medium text-brown"
              >
                Confirm Password *
              </label>
              <Input
                id="reg-confirm-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat your password"
              />
              <div className="mt-1.5 flex flex-wrap gap-3 text-[11px]">
                <span className={password.length >= 8 ? 'text-terracotta font-medium' : 'text-brown-muted'}>
                  ✓ At least 8 characters
                </span>
                <span
                  className={
                    confirmPassword && password === confirmPassword
                      ? 'text-terracotta font-medium'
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
              <LockKeyhole className="h-4 w-4" />
              {loading ? 'Creating Account...' : 'Complete Registration'}
            </Button>
          </form>
        )}

        <div className="mt-6 border-t border-border pt-5 text-center text-xs text-brown-muted">
          Already registered?{' '}
          <Link href="/login" className="font-semibold text-brown underline">
            Sign In with Email or Mobile
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <StoryArtLoader
          fullScreen
          label="Opening Collector Registration..."
          sublabel="Preparing account verification"
        />
      }
    >
      <RegisterFlow />
    </Suspense>
  );
}
