'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { usePathname, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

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
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-[100] print:hidden">
      <div className="h-[3px] w-full overflow-hidden bg-champagne/80">
        <div className="h-full w-2/5 bg-gradient-to-r from-[#132950] via-terracotta to-brown motion-safe:animate-pulse" />
      </div>
      <div className="ml-3 mt-3 inline-flex items-center gap-2 rounded-full border border-border/90 bg-white/95 px-3 py-1.5 text-[11px] font-medium text-brown shadow-elevated backdrop-blur-md sm:ml-5">
        <Image
          src="/images/brand/storyart-mark.png"
          alt=""
          aria-hidden="true"
          width={555}
          height={290}
          className="h-4 w-auto object-contain"
        />
        <Loader2 className="h-3.5 w-3.5 text-terracotta motion-safe:animate-spin" />
        <span>Loading view...</span>
      </div>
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
