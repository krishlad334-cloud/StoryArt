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
      className="pointer-events-none absolute inset-x-2.5 bottom-[150px] z-30 min-[480px]:inset-x-auto min-[480px]:right-4 min-[480px]:w-[336px] md:bottom-[76px] md:right-[88px] lg:bottom-6 lg:right-24 lg:w-[376px] xl:right-28"
    >
      <div className="pointer-events-auto w-full rounded-[4px] border border-[#D8CEBC]/90 bg-[#FBF8F1]/95 p-3 text-left shadow-[0_24px_60px_-15px_rgba(16,44,37,0.24)] backdrop-blur-md min-[380px]:p-4 md:p-5">
        <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#28594B]">
          <Sparkles className="h-3 w-3 shrink-0" />
          <span>Story Art Studio Gallery</span>
        </p>
        <h1 className="mt-1.5 font-serif text-2xl font-medium leading-[1.14] text-[#183D34] lg:text-[28px]">
          Art That Defines Your Space
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#4D5A52]">
          Find the perfect canvas to bring your walls to life.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Link
            href="/collections"
            className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-[3px] bg-[#183D34] px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#F7F2E7] transition-colors hover:bg-[#102C25]"
          >
            <span>Explore</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
          </Link>
          <Link
            href="/shop"
            className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-[3px] border border-[#183D34]/35 bg-white px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#183D34] transition-colors hover:border-[#183D34] hover:bg-[#F7F2E7]"
          >
            <span>Shop All</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
          </Link>
        </div>

        <button
          type="button"
          onClick={onBackToLivingRoom}
          className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-[#4D5A52] transition-colors hover:text-[#183D34]"
        >
          <ArrowLeft className="h-3 w-3" />
          <span>Return to Living Room Showcase</span>
        </button>
      </div>
    </section>
  );
}
