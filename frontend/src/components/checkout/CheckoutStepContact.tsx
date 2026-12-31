'use client';

import React from 'react';
import Link from 'next/link';
import { Button, Input } from '@/components/ui/primitives';
import { User } from '@/types';

interface Props {
  user: User | null;
  guestEmail: string;
  guestPhone: string;
  onGuestEmailChange: (value: string) => void;
  onGuestPhoneChange: (value: string) => void;
  onContinue: () => void;
}

export function CheckoutStepContact({
  user,
  guestEmail,
  guestPhone,
  onGuestEmailChange,
  onGuestPhoneChange,
  onContinue,
}: Props) {
  return (
    <div className="min-w-0 rounded-[4px] border border-border bg-white p-4 shadow-card sm:p-6">
      <h2 className="font-serif text-xl font-medium text-brown sm:text-2xl">Collector Information</h2>
      {user ? (
        <div className="mt-4 rounded-[3px] bg-ivory p-4 text-sm">
          <p className="font-medium text-brown">Signed in as {user.name}</p>
          <p className="text-xs text-brown-muted">
            {user.email} · {user.mobile}
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] bg-champagne/40 p-3 text-xs">
            <span>Have a STORY ART collector account?</span>
            <Link href="/login?redirect=/checkout" className="font-semibold underline">
              Sign In for Saved Addresses &amp; Digital Downloads
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-brown">Guest Email *</label>
              <Input
                type="email"
                required
                value={guestEmail}
                onChange={(e) => onGuestEmailChange(e.target.value)}
                placeholder="collector@example.com"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-brown">Mobile Number *</label>
              <Input
                required
                value={guestPhone}
                onChange={(e) => onGuestPhoneChange(e.target.value)}
                placeholder="+91 98XXXXXXXX"
              />
            </div>
          </div>
        </div>
      )}

      <Button
        onClick={onContinue}
        disabled={!user && !guestEmail.trim()}
        className="mt-6"
      >
        Continue to Delivery
      </Button>
    </div>
  );
}
