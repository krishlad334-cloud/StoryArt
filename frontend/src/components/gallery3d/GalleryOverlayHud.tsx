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
import { formatINR } from '@/lib/utils';
import type { HomepageSection } from '@/types';
import type { GalleryCollectionSection, GallerySceneId } from './types';

interface GalleryOverlayHudProps {
  sceneId: GallerySceneId;
  collections?: GalleryCollectionSection[];
  activeCollectionIndex?: number;
  brandName?: string;
  sections?: HomepageSection[];
  onSelectCollection?: (index: number) => void;
  onBackToLivingRoom: () => void;
  onEnterGallery?: () => void;
  onStepPrev?: () => void;
  onStepNext?: () => void;
  canStepPrev?: boolean;
  canStepNext?: boolean;
}

/**
 * Showroom gallery HUD:
 * - While viewing any exhibition artwork inside the gallery, displays ONLY its clean,
 *   hairline-bordered INR price linked directly to the artwork product page.
 * - At the final destination hall ("final-showcase"), displays the collection finale card.
 */
export function GalleryOverlayHud({
  sceneId,
  collections = [],
  activeCollectionIndex = -1,
  brandName,
  sections = [],
  onBackToLivingRoom,
  onEnterGallery,
  onStepPrev,
  onStepNext,
  canStepPrev = true,
  canStepNext = true,
}: GalleryOverlayHudProps) {
  if (sceneId === 'living-room') {
    if (collections.length === 0 || !onEnterGallery) return null;
    return (
      <div
        data-testid="mobile-enter-gallery-cta"
        className="pointer-events-none fixed inset-x-3 top-[74px] z-30 flex justify-center md:hidden"
      >
        <button
          type="button"
          onClick={onEnterGallery}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#183D34]/25 bg-[#FBF8F1]/92 px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.06em] text-[#183D34] shadow-[0_6px_18px_-6px_rgba(16,44,37,0.22)] backdrop-blur-md transition-transform active:scale-95"
        >
          <Compass className="h-3.5 w-3.5 text-[#28594B]" />
          <span>Explore 3D Gallery ({collections.length})</span>
          <ChevronRight className="h-3.5 w-3.5 text-[#28594B]" />
        </button>
      </div>
    );
  }

  if (sceneId === 'art-gallery' || sceneId === 'transition') {
    const activeSection = activeCollectionIndex >= 0 ? collections[activeCollectionIndex] : undefined;
    const activeArt = activeSection?.artworks[0];
    const price = activeArt?.sellingPrice;
    const hasPrice =
      sceneId === 'art-gallery' &&
      activeCollectionIndex >= 0 &&
      activeSection &&
      price !== null &&
      price !== undefined &&
      Number.isFinite(price) &&
      price > 0;

    const targetHref = activeArt?.slug?.startsWith('shop?')
      ? `/${activeArt.slug}`
      : activeArt?.slug
        ? `/product/${activeArt.slug}`
        : activeSection?.href || '/shop';

    const labelText =
      sceneId === 'transition'
        ? 'Entering Gallery'
        : activeCollectionIndex < 0
          ? 'Gallery Overview'
          : `Wall ${activeCollectionIndex + 1} / ${collections.length}`;

    return (
      <>
        {/* Dedicated Mobile Gallery Navigator Bar (< md) */}
        <div
          data-testid="mobile-gallery-controls"
          className="pointer-events-none fixed inset-x-3 top-3.5 z-40 flex items-center justify-between gap-2 md:hidden"
        >
          <button
            type="button"
            onClick={onBackToLivingRoom}
            aria-label="Back to living room hall"
            className="pointer-events-auto inline-flex h-9 items-center gap-1 rounded-full border border-[#D8CEBC] bg-[#FBF8F1]/92 px-3 text-[11px] font-semibold text-[#183D34] shadow-sm backdrop-blur-md active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Hall</span>
          </button>

          <div className="pointer-events-auto inline-flex h-9 items-center gap-1 rounded-full border border-[#D8CEBC] bg-[#FBF8F1]/92 p-1 shadow-sm backdrop-blur-md">
            <button
              type="button"
              disabled={!canStepPrev}
              onClick={onStepPrev}
              aria-label="Previous gallery artwork"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#183D34] transition-colors hover:bg-[#EDE5D4] disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[82px] px-1 text-center text-[11px] font-semibold tracking-wide text-[#183D34]">
              {labelText}
            </span>
            <button
              type="button"
              disabled={!canStepNext}
              onClick={onStepNext}
              aria-label="Next gallery artwork"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#183D34] transition-colors hover:bg-[#EDE5D4] disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {hasPrice && (
          <div
            data-testid="gallery-price-line"
            className="pointer-events-none fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 flex justify-center lg:bottom-7"
          >
            <Link
              href={targetHref}
              aria-label={`View ${activeArt?.title || activeSection.name} priced at ${formatINR(price)}`}
              className="pointer-events-auto group inline-flex items-center gap-3 rounded-[2px] border-y border-[#183D34]/25 bg-[#FBF8F1]/95 px-4 py-1.5 shadow-[0_8px_24px_-8px_rgba(16,44,37,0.18)] backdrop-blur-sm transition-colors hover:border-[#183D34] hover:bg-[#FBF8F1] sm:gap-4 sm:px-5 sm:py-2"
            >
              <span
                className="h-px w-6 bg-[#B89B66] transition-all group-hover:w-8"
                aria-hidden="true"
              />
              <span className="font-serif text-lg font-semibold leading-none tracking-[0.02em] tabular-nums text-[#183D34] sm:text-xl">
                {formatINR(price)}
              </span>
              <ArrowUpRight
                className="h-3.5 w-3.5 text-[#28594B]/70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#183D34]"
                aria-hidden="true"
              />
              <span
                className="h-px w-6 bg-[#B89B66] transition-all group-hover:w-8"
                aria-hidden="true"
              />
            </Link>
          </div>
        )}
      </>
    );
  }

  if (sceneId !== 'final-showcase') {
    return null;
  }

  const finaleSection = sections.find(
    (sec) =>
      sec.isVisible &&
      (sec.sectionKey === 'final_gallery' || sec.sectionType === 'hero')
  );
  const finaleHeading = finaleSection?.title?.trim() || 'Art That Defines Your Space';
  const finaleSubtitle =
    finaleSection?.subtitle?.trim() || 'Find the perfect canvas to bring your walls to life.';
  const finaleEyebrow = brandName?.trim() ? `${brandName.trim()} Gallery` : 'Story Art Studio Gallery';

  return (
    <section
      data-testid="final-gallery-section"
      aria-label="Final Gallery Collection Showcase"
      className="pointer-events-none absolute inset-x-2.5 bottom-[76px] z-30 min-[480px]:inset-x-auto min-[480px]:left-1/2 min-[480px]:w-[420px] min-[480px]:-translate-x-1/2 md:left-auto md:translate-x-0 md:bottom-[76px] md:right-[88px] md:w-[320px] lg:bottom-6 lg:right-24 lg:w-[376px] xl:right-28"
    >
      <div className="pointer-events-auto w-full rounded-[6px] border border-[#D8CEBC]/95 bg-[#FBF8F1]/95 px-3 py-2.5 text-left shadow-[0_14px_38px_-10px_rgba(16,44,37,0.24)] backdrop-blur-md md:rounded-[4px] md:p-5">
        <p className="inline-flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#28594B] md:text-[10px] md:tracking-[0.2em]">
          <Sparkles className="h-3 w-3 shrink-0" />
          <span>{finaleEyebrow}</span>
        </p>
        <h1 className="mt-1 font-serif text-xl font-medium leading-[1.12] text-[#183D34] md:mt-1.5 md:text-2xl lg:text-[28px]">
          {finaleHeading}
        </h1>
        <p className="mt-1 text-[11px] leading-relaxed text-[#4D5A52] md:mt-1.5 md:text-xs">
          {finaleSubtitle}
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
