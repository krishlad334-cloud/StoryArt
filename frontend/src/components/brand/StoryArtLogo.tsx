import React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

interface LogoProps {
  compact?: boolean;
  iconOnly?: boolean;
  showTagline?: boolean;
  className?: string;
}

export function StoryArtLogo({
  compact = false,
  iconOnly = false,
  showTagline = true,
  className,
}: LogoProps) {
  return (
    <span className={cn('inline-flex items-center select-none', compact ? 'gap-2' : 'gap-3', className)}>
      <Image
        src="/images/brand/storyart-mark.png"
        alt=""
        aria-hidden="true"
        width={555}
        height={290}
        className={cn(
          'shrink-0 object-contain',
          compact ? 'h-8 w-auto min-[375px]:h-9' : 'h-10 w-auto sm:h-12'
        )}
      />
      {!iconOnly && (
        <span
          className={cn(
            'whitespace-nowrap font-sans font-bold uppercase text-[#132950]',
            compact
              ? 'text-[12px] tracking-[0.1em] min-[375px]:text-[13px]'
              : 'text-base tracking-[0.12em] sm:text-lg'
          )}
        >
          STORY ART
        </span>
      )}

      {!compact && !iconOnly && showTagline && (
        <>
          <span
            className="hidden h-7 w-px bg-border min-[520px]:inline-block lg:hidden min-[1180px]:inline-block"
            aria-hidden="true"
          />
          <span className="hidden flex-col text-[9px] font-medium uppercase leading-[1.35] tracking-[0.18em] text-brown-muted min-[520px]:flex lg:hidden min-[1180px]:flex">
            <span>Canvas Art</span>
            <span>For Your Home</span>
          </span>
        </>
      )}
    </span>
  );
}
