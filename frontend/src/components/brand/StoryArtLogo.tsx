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
        alt={iconOnly ? 'Story Art Studio Logo' : ''}
        aria-hidden={iconOnly ? undefined : true}
        width={555}
        height={290}
        sizes="(max-width: 640px) 64px, 96px"
        priority
        className={cn(
          'shrink-0 object-contain',
          compact ? 'h-7 w-auto min-[360px]:h-8' : 'h-10 w-auto sm:h-12'
        )}
      />
      {!iconOnly && (
        <span
          className={cn(
            'whitespace-nowrap font-sans font-bold uppercase text-[#132950]',
            compact
              ? 'text-[11px] tracking-[0.08em] min-[360px]:text-xs min-[360px]:tracking-[0.1em]'
              : 'text-base tracking-[0.12em] sm:text-lg'
          )}
        >
          STORY ART
        </span>
      )}

      {!compact && !iconOnly && showTagline && (
        <>
          <span
            className="hidden h-7 w-px bg-border min-[520px]:inline-block lg:hidden min-[1380px]:inline-block"
            aria-hidden="true"
          />
          <span className="hidden flex-col text-[9px] font-medium uppercase leading-[1.35] tracking-[0.18em] text-brown-muted min-[520px]:flex lg:hidden min-[1380px]:flex">
            <span>Canvas Art</span>
            <span>For Your Home</span>
          </span>
        </>
      )}
    </span>
  );
}
