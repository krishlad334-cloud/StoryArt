'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, RefreshCw } from 'lucide-react';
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
 * Responsive Story Art branded loader featuring the calligraphic SA icon
 * inside an animated gallery ring across mobile, tablet, laptop, and desktop views.
 */
export function StoryArtLoader({
  label = 'Loading Studio...',
  sublabel,
  fullScreen = false,
  actionHref,
  actionLabel,
  className,
}: StoryArtLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex w-full flex-col items-center justify-center px-4 text-center',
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

      <div className="mt-5 flex items-center justify-center gap-2">
        <RefreshCw className="h-3.5 w-3.5 shrink-0 text-terracotta motion-safe:animate-spin" />
        <p className="font-serif text-xl font-medium text-brown sm:text-2xl">{label}</p>
      </div>

      {sublabel && (
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-brown-muted sm:max-w-sm">
          {sublabel}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {actionHref && actionLabel && (
          <Link
            href={actionHref}
            className="inline-flex h-9 items-center gap-1.5 rounded-[3px] border border-brown bg-brown px-4 text-xs font-semibold uppercase tracking-wider text-white shadow-xs transition-colors hover:bg-brown-deep"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.location.reload();
            }
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-[3px] border border-border bg-white px-4 text-xs font-semibold uppercase tracking-wider text-brown shadow-xs transition-colors hover:border-brown hover:bg-champagne/40"
        >
          <RefreshCw className="h-3.5 w-3.5 text-terracotta" />
          <span>Reload</span>
        </button>
      </div>
    </div>
  );
}
