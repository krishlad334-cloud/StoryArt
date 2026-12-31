import React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

interface LogoProps {
  compact?: boolean;
  iconOnly?: boolean;
  className?: string;
}

export function StoryArtLogo({
  compact = false,
  iconOnly = false,
  className,
}: LogoProps) {
  return (
    <span className={cn('inline-flex items-center select-none', compact ? 'gap-2' : 'gap-3', className)}>
      <Image
        src="/images/brand/storyart-mark.png"
        alt={iconOnly ? 'Story Art Studio Logo' : ''}
        aria-hidden={iconOnly ? undefined : true}
        width={260}
        height={136}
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
    </span>
  );
}
