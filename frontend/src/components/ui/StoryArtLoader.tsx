'use client';

import React from 'react';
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

/**
 * Pure Story Art calligraphic SA icon inside an animated circular spinner ring
 * displayed cleanly during page loads and redirects across all viewports.
 */
export function StoryArtLoader({
  label = 'Loading Studio...',
  fullScreen = false,
  className,
}: StoryArtLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={cn(
        'flex w-full items-center justify-center px-4',
        fullScreen ? 'min-h-screen bg-ivory py-12' : 'min-h-[300px] py-12 sm:min-h-[360px]',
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
}
