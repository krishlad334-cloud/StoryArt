'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { usePathname, useSearchParams } from 'next/navigation';

function RouteProgressInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);
  const timerRef = useRef<number | null>(null);
  const routeKey = `${pathname}?${searchParams.toString()}`;

  useEffect(() => {
    setNavigating(false);
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [routeKey]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
        return;
      }

      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        const currentKey = `${window.location.pathname}${window.location.search}`;
        const destKey = `${dest.pathname}${dest.search}`;
        if (currentKey === destKey) return;

        setNavigating(true);
        if (timerRef.current) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => setNavigating(false), 8000);
      } catch {
        // Ignore invalid URL strings
      }
    };

    document.addEventListener('click', handleClick, true);
    return () => {
      document.removeEventListener('click', handleClick, true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!navigating) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Loading view"
      className="pointer-events-none fixed left-3 top-3 z-[100] sm:left-5 sm:top-4 print:hidden"
    >
      <div className="relative flex h-11 w-11 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-champagne border-t-terracotta border-r-brown/45 motion-safe:animate-spin"
        />
        <span
          aria-hidden="true"
          className="absolute inset-1 rounded-full border border-border/60 bg-white/95 shadow-elevated"
        />
        <Image
          src="/images/brand/storyart-mark.png"
          alt=""
          aria-hidden="true"
          width={555}
          height={290}
          className="relative z-10 h-5 w-auto object-contain"
        />
      </div>
      <span className="sr-only">Loading view</span>
    </div>
  );
}

/** Displays a slim gallery progress bar and SA loading badge during route navigation across all views. */
export function RouteProgressBar() {
  return (
    <Suspense fallback={null}>
      <RouteProgressInner />
    </Suspense>
  );
}
