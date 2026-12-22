'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to process password reset request right now.'
      );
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
          <h1 className="mt-6 font-serif text-3xl font-medium text-brown">Reset Password</h1>
        </div>

        {sent ? (
          <div className="mt-6 space-y-4 text-center text-sm text-brown-muted">
            <p>
              If an account exists for <strong>{email}</strong>, a password reset link has been
              dispatched.
            </p>
            <Link href="/login" className="block">
              <Button variant="outline" className="w-full">
                Back to Sign In
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your registered email"
            />
            {error && (
              <p className="rounded-[3px] bg-[#F8E4E4] px-3 py-2 text-xs text-[#8E3535]">
                {error}
              </p>
            )}
            <Button type="submit" disabled={loading} className="w-full">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Sending...' : 'Send Reset Link'}
            </Button>
            <Link
              href="/login"
              className="block text-center text-xs text-brown-muted hover:text-brown"
            >
              Return to Sign In
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
