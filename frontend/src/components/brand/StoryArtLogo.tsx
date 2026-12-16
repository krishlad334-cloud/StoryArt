import React from 'react';
import { cn } from '@/lib/utils';

interface LogoProps {
  compact?: boolean;
  className?: string;
}

export function StoryArtLogo({ compact = false, className }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center select-none', compact ? 'gap-2' : 'gap-3', className)}>
      <svg
        width={compact ? 30 : 36}
        height={compact ? 30 : 36}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn('shrink-0', compact ? 'h-6 w-6 min-[360px]:h-[30px] min-[360px]:w-[30px]' : '')}
      >
        {/* Outer architectural gallery frame */}
        <rect
          x="2"
          y="2"
          width="36"
          height="36"
          rx="1.5"
          stroke="#675548"
          strokeWidth="1.75"
          fill="#F8F4EC"
        />
        {/* Inner mat board */}
        <rect
          x="8"
          y="8"
          width="24"
          height="24"
          stroke="#D8A878"
          strokeWidth="1.35"
          fill="#FFFFFF"
        />
        {/* Story horizon & sculptural arch motif */}
        <path
          d="M12.5 27V20C12.5 15.8579 15.8579 12.5 20 12.5C24.1421 12.5 27.5 15.8579 27.5 20V27"
          stroke="#675548"
          strokeWidth="1.5"
        />
        <circle cx="20" cy="20.5" r="2.5" fill="#D8A878" />
        <line x1="11" y1="27" x2="29" y2="27" stroke="#A8B5A0" strokeWidth="1.5" />
      </svg>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'whitespace-nowrap font-serif font-semibold text-brown',
            compact
              ? 'text-[11px] tracking-[0.11em] min-[360px]:text-sm min-[360px]:tracking-[0.14em] sm:text-lg sm:tracking-[0.2em]'
              : 'text-lg tracking-[0.22em] sm:text-xl'
          )}
        >
          STORY ART
        </span>
        {!compact && (
          <span className="mt-1 hidden text-[9px] font-medium uppercase tracking-[0.26em] text-brown-muted sm:block">
            Every Frame Tells a Story
          </span>
        )}
      </span>
    </span>
  );
}
