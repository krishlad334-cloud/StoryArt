'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Sparkles } from 'lucide-react';
import type { GalleryCollectionSection, GallerySceneId } from './types';

interface GalleryOverlayHudProps {
  sceneId: GallerySceneId;
  collections?: GalleryCollectionSection[];
  activeCollectionIndex?: number;
  onSelectCollection?: (index: number) => void;
  onBackToLivingRoom: () => void;
}

/**
 * Uncluttered gallery overlay: progress pill banners are hidden so only the
 * final destination CTA section ("Art That Defines Your Space") renders cleanly.
 */
export function GalleryOverlayHud({
  sceneId,
  onBackToLivingRoom,
}: GalleryOverlayHudProps) {
  if (sceneId !== 'final-showcase') {
    return null;
  }

  return (
    <section
      data-testid="final-gallery-section"
      aria-label="Final Gallery Collection Showcase"
      className="pointer-events-none absolute inset-x-2.5 bottom-[76px] z-30 min-[480px]:inset-x-auto min-[480px]:left-1/2 min-[480px]:w-[420px] min-[480px]:-translate-x-1/2 md:left-auto md:translate-x-0 md:bottom-[76px] md:right-[88px] md:w-[320px] lg:bottom-6 lg:right-24 lg:w-[376px] xl:right-28"
    >
      <div className="pointer-events-auto w-full rounded-[6px] border border-[#D8CEBC]/95 bg-[#FBF8F1]/95 px-3 py-2.5 text-left shadow-[0_14px_38px_-10px_rgba(16,44,37,0.24)] backdrop-blur-md md:rounded-[4px] md:p-5">
        <p className="inline-flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#28594B] md:text-[10px] md:tracking-[0.2em]">
          <Sparkles className="h-3 w-3 shrink-0" />
          <span>Story Art Studio Gallery</span>
        </p>
        <h1 className="mt-1 font-serif text-xl font-medium leading-[1.12] text-[#183D34] md:mt-1.5 md:text-2xl lg:text-[28px]">
          Art That Defines Your Space
        </h1>
        <p className="mt-1 text-[11px] leading-relaxed text-[#4D5A52] md:mt-1.5 md:text-xs">
          Find the perfect canvas to bring your walls to life.
        </p>

        <div className="mt-2.5 grid grid-cols-2 gap-2 md:mt-4 md:gap-2.5">
          <Link
            href="/collections"
            className="inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-[3px] bg-[#183D34] px-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#F7F2E7] transition-colors hover:bg-[#102C25] md:h-10 md:gap-1.5 md:px-3 md:text-[11px] md:tracking-[0.08em]"
          >
            <span>Explore</span>
            <ArrowUpRight className="h-3 w-3 shrink-0 md:h-3.5 md:w-3.5" />
          </Link>
          <Link
            href="/shop"
            className="inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-[3px] border border-[#183D34]/35 bg-white px-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#183D34] transition-colors hover:border-[#183D34] hover:bg-[#F7F2E7] md:h-10 md:gap-1.5 md:px-3 md:text-[11px] md:tracking-[0.08em]"
          >
            <span>Shop All</span>
            <ArrowUpRight className="h-3 w-3 shrink-0 md:h-3.5 md:w-3.5" />
          </Link>
        </div>

        <button
          type="button"
          onClick={onBackToLivingRoom}
          className="mt-2 inline-flex items-center gap-1.5 text-[10.5px] font-medium tracking-wide text-[#4D5A52] transition-colors hover:text-[#183D34] md:mt-3 md:text-[11px]"
        >
          <ArrowLeft className="h-3 w-3" />
          <span>Return to Living Room Showcase</span>
        </button>
      </div>
    </section>
  );
}
