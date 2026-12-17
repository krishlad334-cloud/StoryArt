import React from 'react';
import { cn } from '@/lib/utils';

interface LogoProps {
  compact?: boolean;
  showTagline?: boolean;
  className?: string;
}

/**
 * Calligraphic brush-script "StoryArt" brand mark with artist-brush "A" stroke
 * and crisp stacked tagline, matching the editorial header composition.
 */
export function StoryArtLogo({ compact = false, showTagline = true, className }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center select-none', compact ? 'gap-2' : 'gap-3', className)}>
      <span className="sr-only">STORY ART</span>
      <svg
        viewBox="0 0 185 68"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn(
          'shrink-0 text-[#262F2B]',
          compact ? 'h-8 w-auto min-[375px]:h-9' : 'h-9 w-auto sm:h-11'
        )}
      >
        {/* Flowing calligraphic "S" */}
        <path
          d="M42 19C43 11 33 6 24 9C15 12 12 20 18 26C24 31 39 34 40 43C41 51 31 57 18 55C10 53 7 47 11 43"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Sweeping decorative cursive loop from bottom of S under "tory" */}
        <path
          d="M14 52C22 61 48 61 73 48"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Script "t" stem & crossbar */}
        <path
          d="M55 15L49 45C48 49 52 50 56 46"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M44 26C52 24 62 24 68 25"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Script "o" */}
        <path
          d="M66 32C61 32 57 38 58 43C59 48 65 49 70 45C74 41 74 33 68 32"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Script "r" */}
        <path
          d="M78 33L74 47M76 37C79 32 84 31 87 33"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Script "y" flowing smoothly right */}
        <path
          d="M91 32L88 43C87 47 92 48 96 42L100 32L93 53C90 59 83 62 79 59"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Interlocked Brushstroke "A" with paintbrush tip at lower-left handle */}
        <path
          d="M132 13C124 27 115 44 106 58"
          stroke="currentColor"
          strokeWidth="3.1"
          strokeLinecap="round"
        />
        {/* Paintbrush ferrule collar & bristle ink drop */}
        <path
          d="M107 56C104 60 98 63 94 64C96 60 100 56 105 54Z"
          fill="currentColor"
        />
        <path
          d="M108 51L111 54"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        {/* Right leg & slanted crossbar of "A" */}
        <path
          d="M132 13L131 47"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M114 39C123 36 132 35 139 36"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Script "r" */}
        <path
          d="M144 33L140 47M142 38C145 32 150 31 153 34"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Script "t" */}
        <path
          d="M164 18L157 44C156 49 161 50 168 45"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M153 28C160 27 169 27 175 28"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>

      {!compact && showTagline && (
        <>
          <span
            className="hidden h-7 w-px bg-border min-[520px]:inline-block lg:hidden min-[1180px]:inline-block"
            aria-hidden="true"
          />
          <span className="hidden flex-col text-[9px] font-medium uppercase leading-[1.35] tracking-[0.18em] text-brown-muted min-[520px]:flex lg:hidden min-[1180px]:flex">
            <span>Every Frame</span>
            <span>Tells a Story</span>
          </span>
        </>
      )}
    </span>
  );
}
