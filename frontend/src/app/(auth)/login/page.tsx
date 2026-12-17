'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { Button, Input } from '@/components/ui/primitives';
import { apiFetch, setStoredAccessToken } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';
import { User } from '@/types';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect') || '';
  const verifyToken = searchParams.get('verify') || '';

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');

  const setUser = useStoryArtStore((s) => s.setUser);
  const mergeGuestCart = useStoryArtStore((s) => s.mergeGuestCart);
  const fetchWishlist = useStoryArtStore((s) => s.fetchWishlist);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  useEffect(() => {
    if (!verifyToken) return;
    apiFetch('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: verifyToken }),
    })
      .then(() => setVerifyMsg('Your email has been verified. Please sign in.'))
      .catch(() => undefined);
  }, [verifyToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ user: User; accessToken?: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ loginId, password }),
      });

      if (res.data.accessToken) {
        setStoredAccessToken(res.data.accessToken);
      }
      setUser(res.data.user);
      await mergeGuestCart();
      await fetchWishlist();
      pushToast({ title: `Welcome back, ${res.data.user.name}`, variant: 'success' });

      if (redirect) {
        router.push(redirect);
      } else if (res.data.user.role !== 'customer') {
        router.push('/admin/dashboard');
      } else {
        router.push('/account/profile');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-12">
      <div className="w-full max-w-md rounded-[4px] border border-border bg-white p-8 shadow-elevated sm:p-10">
        <div className="text-center">
          <Link href="/" className="inline-block">
            <StoryArtLogo />
          </Link>
          <h1 className="mt-6 font-serif text-3xl font-medium text-brown">Collector Sign In</h1>
          <p className="mt-1.5 text-sm text-brown-muted">
            Access your orders, digital downloads, custom frames, and live auction bids.
          </p>
        </div>

        {verifyMsg && (
          <div className="mt-5 rounded-[3px] bg-sage/20 p-3 text-xs text-brown">{verifyMsg}</div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-brown">Email or Login ID</label>
            <Input
              type="text"
              required
              autoComplete="username"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="collector@storyart.gallery or admin ID"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label className="font-medium text-brown">Password</label>
              <Link href="/forgot-password" className="text-brown-muted hover:text-brown">
                Forgot password?
              </Link>
            </div>
            <Input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="rounded-[3px] bg-[#F8E4E4] px-3 py-2 text-xs text-[#8E3535]">{error}</p>
          )}

          <Button type="submit" disabled={loading} size="lg" className="w-full">
            {loading ? 'Signing In...' : 'Sign In'}
          </Button>
        </form>

        <div className="mt-6 border-t border-border pt-5 text-center text-xs text-brown-muted">
          New to STORY ART?{' '}
          <Link href="/register" className="font-semibold text-brown underline">
            Create a Collector Account
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center">Loading sign in...</div>}>
      <LoginForm />
    </Suspense>
  );
}
