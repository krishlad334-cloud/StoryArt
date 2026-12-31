'use client';

import React, { useEffect } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

interface StoryArtLoaderProps {
  label?: string;
  sublabel?: string;
  fullScreen?: boolean;
  actionHref?: string;
  actionLabel?: string;
  className?: string;
}

let activeFullScreenLoaders = 0;

/**
 * Pure Story Art calligraphic SA icon inside an animated circular spinner ring.
 * Covers the viewport exclusively during reloads/redirects so header, footer, and nav chrome stay hidden.
 */
export function StoryArtLoader({
  label = 'Loading Studio...',
  fullScreen = true,
  className,
}: StoryArtLoaderProps) {
  useEffect(() => {
    if (!fullScreen || typeof document === 'undefined') return undefined;
    activeFullScreenLoaders += 1;
    document.documentElement.dataset.storyartLoading = 'true';
    return () => {
      activeFullScreenLoaders = Math.max(0, activeFullScreenLoaders - 1);
      if (activeFullScreenLoaders === 0) {
        delete document.documentElement.dataset.storyartLoading;
      }
    };
  }, [fullScreen]);

  const content = (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={cn(
        'flex items-center justify-center px-4',
        fullScreen
          ? 'fixed inset-0 z-[120] h-dvh w-screen overflow-hidden bg-ivory print:hidden'
          : 'min-h-[300px] w-full py-12 sm:min-h-[360px]',
        className
      )}
    >
      <div className="relative flex h-20 w-20 items-center justify-center sm:h-24 sm:w-24">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-champagne border-t-terracotta border-r-brown/45 motion-safe:animate-spin"
        />
        <span
          aria-hidden="true"
          className="absolute inset-1.5 rounded-full border border-border/60 bg-white/95 shadow-card"
        />
        <Image
          src="/images/brand/storyart-mark.png"
          alt="STORY ART"
          width={555}
          height={290}
          priority
          className="relative z-10 h-9 w-auto object-contain sm:h-11"
        />
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );

  if (fullScreen) {
    // Non-fixed wrapper prevents Next.js ScrollAndFocusHandler from warning about fixed root elements in loading.tsx
    return <div className="relative min-h-dvh w-full bg-ivory print:hidden">{content}</div>;
  }

  return content;
}
