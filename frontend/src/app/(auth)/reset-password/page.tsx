'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';
import { Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get('token') || '';

  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      router.push('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-12">
      <div className="w-full max-w-md rounded-[4px] border border-border bg-white p-8 shadow-elevated">
        <div className="text-center">
          <Link href="/" className="inline-block">
            <StoryArtLogo />
          </Link>
          <h1 className="mt-6 font-serif text-3xl font-medium text-brown">Choose New Password</h1>
        </div>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {!token && (
            <div className="rounded-[3px] bg-[#F8E4E4] px-3 py-2.5 text-xs text-[#8E3535]">
              Reset token missing or expired. Please{' '}
              <Link href="/forgot-password" className="font-semibold underline">
                request a new password reset link
              </Link>
              .
            </div>
          )}
          <Input
            type="password"
            required
            minLength={8}
            disabled={!token}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
          />
          {error && (
            <p className="rounded-[3px] bg-[#F8E4E4] px-3 py-2 text-xs text-[#8E3535]">
              {error}
            </p>
          )}
          <Button type="submit" disabled={loading || !token} className="w-full">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Updating...' : 'Update Password'}
          </Button>
        </form>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <StoryArtLoader
          fullScreen
          label="Loading Password Recovery..."
          sublabel="Verifying reset session"
        />
      }
    >
      <ResetForm />
    </Suspense>
  );
}
