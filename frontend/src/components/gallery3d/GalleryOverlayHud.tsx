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
      className="pointer-events-none absolute inset-0 z-30 flex items-end justify-center px-4 pb-[154px] sm:items-center sm:pb-0"
    >
      <div className="pointer-events-auto w-full max-w-xl rounded-[6px] border border-[#D8CEBC]/90 bg-[#FBF8F1]/92 p-6 text-center shadow-[0_28px_70px_-15px_rgba(16,44,37,0.32)] backdrop-blur-md sm:p-9">
        <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#28594B]">
          <Sparkles className="h-3 w-3" />
          <span>Story Art Studio Gallery</span>
        </p>
        <h1 className="mt-2 font-serif text-3xl font-medium leading-[1.12] text-[#183D34] sm:text-[42px]">
          Art That Defines Your Space
        </h1>
        <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#4D5A52]">
          Find the perfect canvas to bring your walls to life.
        </p>

        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/collections"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[3px] bg-[#183D34] px-6 text-xs font-semibold uppercase tracking-[0.12em] text-[#F7F2E7] transition-colors hover:bg-[#102C25]"
          >
            <span>Explore Collection</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/shop"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[3px] border border-[#183D34]/35 bg-white px-6 text-xs font-semibold uppercase tracking-[0.12em] text-[#183D34] transition-colors hover:border-[#183D34] hover:bg-[#F7F2E7]"
          >
            <span>Shop All Artwork</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <button
          type="button"
          onClick={onBackToLivingRoom}
          className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-[#4D5A52] transition-colors hover:text-[#183D34]"
        >
          <ArrowLeft className="h-3 w-3" />
          <span>Return to Living Room Showcase</span>
        </button>
      </div>
    </section>
  );
}
