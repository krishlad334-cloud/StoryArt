'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { Button, Input } from '@/components/ui/primitives';
import { apiFetch, setStoredAuthTokens } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';
import { User } from '@/types';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const setUser = useStoryArtStore((s) => s.setUser);
  const mergeGuestCart = useStoryArtStore((s) => s.mergeGuestCart);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ user: User; accessToken?: string; refreshToken?: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, mobile, password }),
      });

      if (res.data.accessToken || res.data.refreshToken) {
        setStoredAuthTokens(res.data.accessToken, res.data.refreshToken);
      }
      setUser(res.data.user);
      await mergeGuestCart();
      pushToast({ title: 'Welcome to STORY ART!', variant: 'success' });
      router.push('/account/profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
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
          <h1 className="mt-6 font-serif text-3xl font-medium text-brown">
            Create Collector Account
          </h1>
          <p className="mt-1.5 text-sm text-brown-muted">
            Join STORY ART to discover canvas artwork and curate your wishlist.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-brown">Full Name</label>
            <Input
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Meera Nair"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brown">Email Address</label>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="meera@example.com"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brown">Mobile Number</label>
            <Input
              required
              minLength={8}
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="+91 98XXXXXXXX"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brown">
              Password (min 8 characters)
            </label>
            <Input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="rounded-[3px] bg-[#F8E4E4] px-3 py-2 text-xs text-[#8E3535]">{error}</p>
          )}

          <Button type="submit" disabled={loading} size="lg" className="w-full">
            {loading ? 'Creating Account...' : 'Create Account'}
          </Button>
        </form>

        <div className="mt-6 border-t border-border pt-5 text-center text-xs text-brown-muted">
          Already registered?{' '}
          <Link href="/login" className="font-semibold text-brown underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
