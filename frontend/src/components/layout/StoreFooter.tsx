'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { StoryArtLogo } from '@/components/brand/StoryArtLogo';
import { apiFetch } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';

export function StoreFooter() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const user = useStoryArtStore((s) => s.user);
  const pushToast = useStoryArtStore((s) => s.pushToast);
  const isAdminUser = Boolean(user && user.role !== 'customer');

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
        title: 'Welcome to the STORY ART Collector Journal',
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
    <footer className="border-t border-border bg-champagne/80 text-brown">
      <div className="gallery-container py-14 sm:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <StoryArtLogo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-brown-muted">
              Curated original artworks, solid timber &amp; champagne brass picture frames, bespoke
              custom framing, instant archival print templates, and weekly Seven Days Live Auctions.
            </p>
            <p className="mt-4 text-xs text-brown-muted">
              Kala Ghoda Art Precinct · Mumbai, Maharashtra 400001
            </p>
          </div>

          {/* Shop Links */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-brown">
              Collections
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-brown-muted">
              <li>
                <Link href="/shop?category=wall-art" className="hover:text-brown">
                  Wall Art
                </Link>
              </li>
              <li>
                <Link href="/shop?category=wooden-frames" className="hover:text-brown">
                  Wooden Frames
                </Link>
              </li>
              <li>
                <Link href="/shop?category=metal-frames" className="hover:text-brown">
                  Metal Frames
                </Link>
              </li>
              <li>
                <Link href="/shop?category=canvas-art" className="hover:text-brown">
                  Canvas Art
                </Link>
              </li>
              <li>
                <Link href="/shop?category=digital-templates" className="hover:text-brown">
                  Digital Templates
                </Link>
              </li>
              <li>
                <Link href="/customize" className="hover:text-brown">
                  Custom Frame Builder
                </Link>
              </li>
            </ul>
          </div>

          {/* Gallery & Help */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-brown">
              Atelier &amp; Care
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-brown-muted">
              <li>
                <Link href="/auction" className="hover:text-brown">
                  Seven Days Live Auction
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-brown">
                  About Story Art
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-brown">
                  Contact Concierge
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-brown">
                  Collector FAQ
                </Link>
              </li>
              <li>
                <Link href="/track-order" className="hover:text-brown">
                  Track Order
                </Link>
              </li>
            </ul>
          </div>

          {/* Policies & Newsletter */}
          <div className="lg:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-brown">
              Collector Journal
            </h3>
            <p className="mt-3 text-sm text-brown-muted">
              Private previews of upcoming auctions, seasonal releases, and interior framing notes.
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                className="h-11 flex-1 rounded-[3px] border border-border bg-white px-3.5 text-sm text-brown placeholder:text-brown-soft focus:border-brown focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="h-11 rounded-[3px] bg-brown px-5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-brown-deep disabled:opacity-60"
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
              <Link href="/policies/auction-terms" className="hover:text-brown">
                Auction Terms
              </Link>
              <Link href="/policies/digital-license" className="hover:text-brown">
                Digital License
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 text-center text-xs text-brown-muted md:flex-row md:text-left">
          <p>© {new Date().getFullYear()} STORY ART Gallery &amp; Framing Atelier. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <span>Insured Pan-India Delivery · Secure Razorpay Payments</span>
            <Link
              href={isAdminUser ? '/admin/dashboard' : '/login?redirect=/admin/dashboard'}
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
