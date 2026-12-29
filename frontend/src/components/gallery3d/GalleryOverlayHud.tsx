'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Sparkles,
} from 'lucide-react';
import type { GalleryCollectionSection, GallerySceneId } from './types';

interface GalleryOverlayHudProps {
  sceneId: GallerySceneId;
  collections: GalleryCollectionSection[];
  activeCollectionIndex: number;
  onSelectCollection: (index: number) => void;
  onBackToLivingRoom: () => void;
}

/**
 * Minimal architectural showroom HUD:
 * - Single-line collector station pill across the 15 isolated gallery chambers
 * - Clean transitions and final CTA overlay without obstructing room visuals
 */
export function GalleryOverlayHud({
  sceneId,
  collections,
  activeCollectionIndex,
  onSelectCollection,
  onBackToLivingRoom,
}: GalleryOverlayHudProps) {
  if (sceneId === 'living-room') return null;

  if (sceneId === 'transition') {
    return (
      <div
        data-testid="gallery-transition-banner"
        className="pointer-events-none absolute inset-x-4 bottom-20 z-30 flex justify-center md:bottom-8"
      >
        <div className="inline-flex items-center gap-2.5 rounded-full border border-[#D8CEBC]/90 bg-[#FBF8F1]/92 px-4 py-2 text-xs font-medium tracking-[0.06em] text-[#183D34] shadow-lg backdrop-blur-md">
          <Compass className="h-3.5 w-3.5 text-[#28594B]" />
          <span>Entering the Luxury Canvas Showroom…</span>
        </div>
      </div>
    );
  }

  if (sceneId === 'final-showcase') {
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

  const safeIdx = Math.max(0, Math.min(collections.length - 1, activeCollectionIndex));
  const activeCollection = collections[safeIdx];
  if (!activeCollection) return null;

  const singleWork = activeCollection.artworks[0];
  const exploreHref =
    singleWork && !singleWork.slug.startsWith('shop?')
      ? `/product/${singleWork.slug}`
      : activeCollection.href;

  return (
    <div
      data-testid="gallery-collection-panel"
      aria-label={`Showroom room ${safeIdx + 1}: ${singleWork?.title || activeCollection.name}`}
      className="pointer-events-none absolute inset-x-3 bottom-[80px] z-30 flex items-center justify-between pr-16 md:inset-x-6 md:bottom-[76px] md:pr-20 lg:inset-x-10 lg:bottom-6 lg:pr-24"
    >
      <div className="pointer-events-auto inline-flex max-w-full items-center gap-2 rounded-full border border-[#D8CEBC]/90 bg-[#FBF8F1]/92 px-3 py-1.5 shadow-lg backdrop-blur-md sm:gap-2.5 sm:px-4 sm:py-2">
        <button
          type="button"
          onClick={onBackToLivingRoom}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#4D5A52] transition-colors hover:bg-[#EFE7D8] hover:text-[#183D34]"
          aria-label="Back to Living Room"
          title="Return to Living Room"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>

        <span
          data-testid="gallery-station-counter"
          className="shrink-0 font-serif text-xs font-semibold text-[#183D34] tabular-nums sm:text-sm"
        >
          {String(safeIdx + 1).padStart(2, '0')} / {String(collections.length).padStart(2, '0')}
        </span>

        <h2 className="truncate font-serif text-sm font-medium text-[#183D34] sm:text-base">
          {singleWork?.title || activeCollection.name}
        </h2>

        <span className="hidden rounded-full bg-[#EFE7D8] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#28594B] md:inline-block">
          {activeCollection.name}
        </span>

        <div className="flex shrink-0 items-center gap-0.5 border-l border-[#D8CEBC] pl-2">
          <button
            type="button"
            disabled={safeIdx <= 0}
            onClick={() => onSelectCollection(Math.max(0, safeIdx - 1))}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#183D34] transition-colors hover:bg-[#EFE7D8] disabled:opacity-30"
            aria-label="Previous showroom canvas"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={safeIdx >= collections.length - 1}
            onClick={() => onSelectCollection(Math.min(collections.length - 1, safeIdx + 1))}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#183D34] transition-colors hover:bg-[#EFE7D8] disabled:opacity-30"
            aria-label="Next showroom canvas"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="hidden items-center gap-1 xl:flex" role="tablist" aria-label="Showroom canvases">
          {collections.map((col, idx) => (
            <button
              key={col.key}
              type="button"
              role="tab"
              aria-selected={idx === safeIdx}
              data-testid={`gallery-tab-${idx}`}
              aria-label={col.artworks[0]?.title || col.name}
              onClick={() => onSelectCollection(idx)}
              className={`h-1.5 rounded-full transition-all ${
                idx === safeIdx
                  ? 'w-5 bg-[#183D34]'
                  : 'w-1.5 bg-[#183D34]/25 hover:bg-[#183D34]/55'
              }`}
            />
          ))}
        </div>

        <Link
          href={exploreHref}
          className="inline-flex shrink-0 items-center gap-1 border-l border-[#D8CEBC] pl-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#28594B] hover:text-[#102C25] sm:pl-2.5 sm:text-[11px] sm:tracking-[0.1em]"
        >
          <span className="sm:hidden">Shop</span>
          <span className="hidden sm:inline">Explore</span>
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
