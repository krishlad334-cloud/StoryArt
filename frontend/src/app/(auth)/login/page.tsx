'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { Button, Input } from '@/components/ui/primitives';
import { apiFetch, hasUsableSession, setStoredAuthTokens, warmBackendOnce } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';
import { User } from '@/types';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect') || '';
  const redirect = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '';
  const verifyToken = searchParams.get('verify') || '';
  const resetSuccess = searchParams.get('reset') === '1';
  const isAdminIntent = redirect.startsWith('/admin');

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);
  const [error, setError] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');
  const submittedNavRef = useRef(false);

  const user = useStoryArtStore((s) => s.user);
  const authLoaded = useStoryArtStore((s) => s.authLoaded);
  const setUser = useStoryArtStore((s) => s.setUser);
  const fetchCart = useStoryArtStore((s) => s.fetchCart);
  const fetchWishlist = useStoryArtStore((s) => s.fetchWishlist);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    // Warm up backend TLS, server instance & DB pool once and prefetch public auth routes
    warmBackendOnce();
    router.prefetch('/register');
    router.prefetch('/forgot-password');
  }, [router]);

  useEffect(() => {
    if (!verifyToken) return;
    apiFetch('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: verifyToken }),
    })
      .then(() => setVerifyMsg('Your email has been verified. Please sign in.'))
      .catch(() => undefined);
  }, [verifyToken]);

  useEffect(() => {
    if (submittedNavRef.current || !authLoaded || !user || !hasUsableSession()) return;
    if (user.role !== 'customer') {
      router.replace(
        redirect && redirect.startsWith('/admin') && redirect !== '/admin/login'
          ? redirect
          : '/admin/dashboard'
      );
      return;
    }
    if (!isAdminIntent) {
      router.replace(redirect || '/account/profile');
    }
  }, [authLoaded, user, isAdminIntent, redirect, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setWakingServer(false);
    setError('');
    let navigating = false;
    const wakeTimer = window.setTimeout(() => setWakingServer(true), 2500);
    try {
      const normalizedId = loginId.trim();
      const res = await apiFetch<{ user: User; accessToken?: string; refreshToken?: string }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ loginId: normalizedId, password }),
        }
      );

      if (res.data.accessToken || res.data.refreshToken) {
        setStoredAuthTokens(res.data.accessToken, res.data.refreshToken, res.data.user.role);
      }

      if (isAdminIntent && res.data.user.role === 'customer') {
        setUser(res.data.user);
        window.setTimeout(() => {
          void Promise.allSettled([fetchCart(), fetchWishlist()]);
        }, 250);
        setError(
          'Signed in with a Collector account. Administrator credentials are required for the Admin Portal.'
        );
        return;
      }

      submittedNavRef.current = true;
      navigating = true;
      pushToast({ title: `Welcome back, ${res.data.user.name}`, variant: 'success' });
      setUser(res.data.user);

      const target =
        res.data.user.role !== 'customer'
          ? redirect && redirect.startsWith('/admin') && redirect !== '/admin/login'
            ? redirect
            : '/admin/dashboard'
          : redirect && !isAdminIntent
            ? redirect
            : '/account/profile';

      router.replace(target);
      window.setTimeout(() => {
        if (window.location.pathname === '/login') {
          window.location.replace(target);
        }
      }, 1200);

      if (res.data.user.role === 'customer') {
        window.setTimeout(() => {
          void Promise.allSettled([fetchCart(), fetchWishlist()]);
        }, 350);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      window.clearTimeout(wakeTimer);
      if (!navigating) {
        setLoading(false);
        setWakingServer(false);
      }
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-3.5 py-8 sm:px-4 sm:py-12">
      <div className="w-full max-w-md rounded-[4px] border border-border bg-white p-5 shadow-elevated sm:p-10">
        <div className="text-center">
          <Link href="/" className="inline-block">
            <StoryArtLogo />
          </Link>
          {isAdminIntent && (
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-champagne/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brown">
              <ShieldCheck className="h-3.5 w-3.5 text-terracotta" />
              Admin Studio Access
            </div>
          )}
          <h1 className="mt-5 font-serif text-3xl font-medium text-brown">
            {isAdminIntent ? 'Administrator Sign In' : 'Collector Sign In'}
          </h1>
          <p className="mt-1.5 text-sm text-brown-muted">
            {isAdminIntent
              ? 'Sign in with your administrator email or login ID to manage the gallery.'
              : 'Access your orders, digital downloads, custom frames, and live auction bids.'}
          </p>
        </div>

        {verifyMsg && (
          <div className="mt-5 rounded-[3px] bg-sage/20 p-3 text-xs text-brown">{verifyMsg}</div>
        )}
        {resetSuccess && !verifyMsg && (
          <div className="mt-5 rounded-[3px] bg-sage/20 p-3 text-xs text-brown">
            Password updated successfully. Sign in below with your new password.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-id" className="mb-1 block text-xs font-medium text-brown">
              Email Address, Mobile Number, or Login ID
            </label>
            <Input
              id="login-id"
              type="text"
              required
              autoComplete="username"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="name@example.com or +91 98XXXXXXXX"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label htmlFor="login-password" className="font-medium text-brown">
                Password
              </label>
              <Link href="/forgot-password" className="text-brown-muted hover:text-brown">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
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

          {error && (
            <p className="rounded-[3px] bg-[#F8E4E4] px-3 py-2 text-xs text-[#8E3535]">{error}</p>
          )}

          <Button type="submit" disabled={loading} size="lg" className="w-full">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Signing In...' : 'Sign In'}
          </Button>
          {wakingServer && loading && (
            <p className="text-center text-[11px] text-brown-muted">
              Connecting to gallery server — first sign-in after idle may take a few seconds…
            </p>
          )}
        </form>

        <div className="mt-6 space-y-3 border-t border-border pt-5 text-center text-xs text-brown-muted">
          <p>
            New to STORY ART?{' '}
            <Link href="/register" className="font-semibold text-brown underline">
              Create a Collector Account
            </Link>
          </p>
          <p>
            <Link
              href="/admin/login"
              prefetch={false}
              className="inline-flex items-center gap-1.5 font-medium text-brown-muted transition-colors hover:text-brown"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-terracotta" />
              <span>Admin Portal Login</span>
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <StoryArtLoader
          fullScreen
          label="Opening Sign In..."
          sublabel="Preparing your Story Art gallery studio"
        />
      }
    >
      <LoginForm />
    </Suspense>
  );
}
