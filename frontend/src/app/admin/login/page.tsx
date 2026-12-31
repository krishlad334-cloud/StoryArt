'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { Button, Input } from '@/components/ui/primitives';
import { apiFetch, hasUsableSession, setStoredAuthTokens, warmBackendOnce } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';
import { User } from '@/types';

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect') || '/admin/dashboard';
  const resetSuccess = searchParams.get('reset') === '1';

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);
  const [error, setError] = useState('');
  const submittedNavRef = useRef(false);

  const user = useStoryArtStore((s) => s.user);
  const authLoaded = useStoryArtStore((s) => s.authLoaded);
  const setUser = useStoryArtStore((s) => s.setUser);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    warmBackendOnce();
    router.prefetch('/forgot-password?from=admin');
  }, [router]);

  useEffect(() => {
    if (submittedNavRef.current) return;
    if (authLoaded && user && user.role !== 'customer' && hasUsableSession()) {
      const target = redirect.startsWith('/admin') && redirect !== '/admin/login'
        ? redirect
        : '/admin/dashboard';
      router.replace(target);
    }
  }, [authLoaded, user, redirect, router]);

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

      if (res.data.user.role === 'customer') {
        void apiFetch('/auth/logout', {
          method: 'POST',
          body: res.data.refreshToken
            ? JSON.stringify({ refreshToken: res.data.refreshToken })
            : undefined,
        }).catch(() => undefined);
        setError('This account is registered as a Customer and cannot access the Admin Portal.');
        return;
      }

      if (res.data.accessToken || res.data.refreshToken) {
        setStoredAuthTokens(res.data.accessToken, res.data.refreshToken, res.data.user.role);
      }
      submittedNavRef.current = true;
      navigating = true;
      pushToast({ title: `Welcome to Admin Studio, ${res.data.user.name}`, variant: 'success' });
      setUser(res.data.user);

      const target =
        redirect.startsWith('/admin') && redirect !== '/admin/login'
          ? redirect
          : '/admin/dashboard';
      router.replace(target);
      window.setTimeout(() => {
        if (window.location.pathname === '/admin/login') {
          window.location.replace(target);
        }
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in to Admin Portal');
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
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-champagne/65 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brown">
            <ShieldCheck className="h-3.5 w-3.5 text-terracotta" />
            Story Art Studio Portal
          </div>
          <h1 className="mt-4 font-serif text-3xl font-medium text-brown">
            Administrator Sign In
          </h1>
          <p className="mt-1.5 text-sm text-brown-muted">
            Sign in to manage canvas artworks, inventory, orders, auctions, and payments.
          </p>
        </div>

        {resetSuccess && (
          <div className="mt-5 rounded-[3px] bg-sage/20 p-3 text-xs text-brown">
            Administrator password updated successfully. Sign in with your new password.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-login-id" className="mb-1 block text-xs font-medium text-brown">
              Admin Email or Login ID
            </label>
            <Input
              id="admin-login-id"
              type="text"
              required
              autoComplete="username"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="Email or Login ID"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label htmlFor="admin-password" className="font-medium text-brown">
                Password
              </label>
              <Link href="/forgot-password?from=admin" className="text-brown-muted hover:text-brown">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="admin-password"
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
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {loading ? 'Verifying Credentials...' : 'Sign In to Admin Portal'}
          </Button>
          {wakingServer && loading && (
            <p className="text-center text-[11px] text-brown-muted">
              Connecting to studio server — first sign-in after idle may take a few seconds…
            </p>
          )}
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-brown-muted">
          <Link href="/" className="hover:text-brown underline">
            Return to Storefront
          </Link>
          <Link href="/login" className="hover:text-brown underline">
            Collector Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <StoryArtLoader
          fullScreen
          label="Loading Admin Studio Portal..."
          sublabel="Preparing administrator sign in"
        />
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
