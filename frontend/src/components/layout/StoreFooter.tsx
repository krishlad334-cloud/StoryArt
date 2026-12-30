'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { apiFetch } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';

export function StoreFooter() {
  const pathname = usePathname() || '/';
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const user = useStoryArtStore((s) => s.user);
  const pushToast = useStoryArtStore((s) => s.pushToast);
  const isAdminUser = Boolean(user && user.role !== 'customer');
  const protectedPrefetch = user ? undefined : false;

  const isLandingPage = pathname === '/' || pathname === '/landing';
  if (!isLandingPage) {
    return null;
  }

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      await apiFetch('/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setEmail('');
      pushToast({
        title: 'Inquiry sent to Story Art',
        description: 'Our gallery team has received your email on our studio desk.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Subscription failed',
        description: err instanceof Error ? err.message : 'Please enter a valid email',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="border-t border-border bg-champagne/80 text-brown print:hidden">
      <div className="gallery-container py-10 sm:py-16">
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 md:gap-10 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-2 lg:col-span-4">
            <StoryArtLogo />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-brown-muted sm:mt-4">
              Story Art Studio curates unframed, gallery-wrapped canvas art and designer printed
              roller blinds made to bring colour, texture, and character to the spaces you call home.
            </p>
            <p className="mt-4 text-xs text-brown-muted">
              Story Art Studio · Kala Ghoda Art Precinct, Mumbai 400001
            </p>
          </div>

          {/* Shop Links */}
          <div className="min-w-0 lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-brown">
              Collections
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-brown-muted sm:mt-4 sm:space-y-2.5">
              <li>
                <Link href="/shop?category=wall-art" prefetch={protectedPrefetch} className="hover:text-brown">
                  Wall Art
                </Link>
              </li>
              <li>
                <Link href="/shop?category=canvas-art" prefetch={protectedPrefetch} className="hover:text-brown">
                  Canvas Art
                </Link>
              </li>
              <li>
                <Link href="/shop?category=abstract-art" prefetch={protectedPrefetch} className="hover:text-brown">
                  Abstract Canvas
                </Link>
              </li>
              <li>
                <Link href="/shop?category=roller-blinds" prefetch={protectedPrefetch} className="hover:text-brown">
                  Printed Roller Blinds
                </Link>
              </li>
              <li>
                <Link href="/auction" prefetch={protectedPrefetch} className="hover:text-brown">
                  Live Canvas Auctions
                </Link>
              </li>
            </ul>
          </div>

          {/* Gallery & Help */}
          <div className="min-w-0 lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-brown">
              Help &amp; About
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-brown-muted sm:mt-4 sm:space-y-2.5">
              <li>
                <Link href="/about" className="hover:text-brown">
                  About Story Art
                </Link>
              </li>
              <li>
                <Link href="/contact" prefetch={protectedPrefetch} className="hover:text-brown">
                  Contact Concierge
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-brown">
                  Collector FAQ
                </Link>
              </li>
              <li>
                <Link href="/track-order" prefetch={protectedPrefetch} className="hover:text-brown">
                  Track Order
                </Link>
              </li>
            </ul>
          </div>

          {/* Policies & Single Landing Collector Inquiry / Journal */}
          <div className="col-span-2 min-w-0 lg:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-brown">
              Private Collector List
            </h3>
            <p className="mt-3 text-sm text-brown-muted">
              Enter your email for new canvas releases, private auction previews, and gallery inquiries.
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                className="h-11 w-full min-w-0 rounded-[3px] border border-border bg-white px-3.5 text-sm text-brown placeholder:text-brown-soft focus:border-brown focus:outline-none sm:flex-1"
              />
              <button
                type="submit"
                disabled={submitting}
                className="h-11 w-full rounded-[3px] bg-brown px-5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-brown-deep disabled:opacity-60 sm:w-auto"
              >
                {submitting ? 'Joining...' : 'Subscribe'}
              </button>
            </form>

            <div className="mt-6 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-brown-muted">
              <Link href="/policies/shipping" className="hover:text-brown">
                Shipping Policy
              </Link>
              <Link href="/policies/returns" className="hover:text-brown">
                Returns &amp; Refunds
              </Link>
              <Link href="/policies/privacy" className="hover:text-brown">
                Privacy Policy
              </Link>
              <Link href="/policies/terms" className="hover:text-brown">
                Terms
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 text-center text-xs text-brown-muted sm:mt-12 md:flex-row md:text-left">
          <p>© {new Date().getFullYear()} Story Art Studio (STORY ART Canvas Gallery). All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <span>Insured Pan-India Delivery · Secure Razorpay Payments</span>
            <Link
              href={isAdminUser ? '/admin/dashboard' : '/admin/login'}
              prefetch={false}
              className="inline-flex h-9 items-center gap-1.5 rounded-[3px] border border-brown/30 bg-white/80 px-3.5 text-xs font-semibold uppercase tracking-wider text-brown transition-colors hover:border-brown hover:bg-white"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-terracotta" />
              {isAdminUser ? 'Admin Dashboard' : 'Admin Login'}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
