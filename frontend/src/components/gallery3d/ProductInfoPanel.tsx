'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Check, Loader2, Maximize2, ShoppingBag } from 'lucide-react';
import { formatINR } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import type { ShowcaseArtwork } from './types';

interface ProductInfoPanelProps {
  artwork: ShowcaseArtwork;
  activeIndex: number;
  totalCount: number;
  visible: boolean;
  onSelectSlot?: (index: number) => void;
}

/**
 * Floating luxury product card visually anchored alongside the 3D wall-mounted canvas.
 * Connects dynamically to existing product detail routes and authenticated Cart actions.
 */
export function ProductInfoPanel({
  artwork,
  activeIndex,
  totalCount,
  visible,
  onSelectSlot,
}: ProductInfoPanelProps) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const user = useStoryArtStore((s) => s.user);
  const addToCart = useStoryArtStore((s) => s.addToCart);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const viewHref = artwork.productId
    ? `/product/${artwork.slug}`
    : `/shop?search=${encodeURIComponent(artwork.title)}`;

  const hasDiscount = Boolean(artwork.originalPrice && artwork.originalPrice > artwork.price);

  const handleAddToCart = async () => {
    if (!user) {
      pushToast({
        title: 'Sign in required',
        description: `Sign in to add "${artwork.title}" to your gallery bag.`,
        variant: 'default',
      });
      router.push(`/login?redirect=${encodeURIComponent(viewHref)}`);
      return;
    }

    if (!artwork.productId) {
      router.push(viewHref);
      return;
    }

    if (!artwork.inStock) {
      pushToast({
        title: 'Currently out of stock',
        description: 'Open artwork details to view alternate canvas sizes.',
        variant: 'default',
      });
      router.push(viewHref);
      return;
    }

    setAdding(true);
    const ok = await addToCart({
      productId: artwork.productId,
      variantId: artwork.variantId,
      quantity: 1,
    });
    setAdding(false);
    if (ok) {
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1800);
    }
  };

  return (
    <div
      aria-hidden={!visible}
      className={`pointer-events-none absolute inset-x-3 bottom-[144px] z-30 transition-all duration-500 ease-out sm:inset-x-auto sm:bottom-8 sm:right-6 md:bottom-auto md:top-1/2 md:-translate-y-1/2 lg:right-14 xl:right-32 ${
        visible
          ? 'translate-y-0 opacity-100'
          : 'translate-y-4 opacity-0'
      }`}
    >
      <div
        className={`relative flex items-center gap-3 ${
          visible ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Subtle Horizontal Architectural Pointer Line Connecting Panel to Wall Canvas */}
        <div
          aria-hidden="true"
          className="hidden items-center md:flex"
        >
          <span className="h-2.5 w-2.5 rounded-full border border-[#B89B66] bg-[#F7F2E7] shadow-sm" />
          <span className="h-px w-8 bg-gradient-to-r from-[#B89B66] to-[#183D34]/40 lg:w-12" />
        </div>

        {/* Luxury Editorial Glassmorphic Product Card */}
        <div className="w-full max-w-[360px] rounded-[4px] border border-[#D8CEBC]/90 bg-[#FBF8F1]/92 p-3.5 shadow-[0_24px_60px_-15px_rgba(16,44,37,0.22)] backdrop-blur-md sm:w-[340px] sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#748078]">
            <span className="truncate text-[#28594B]">{artwork.categoryLabel}</span>
            <div className="flex items-center gap-1">
              {Array.from({ length: totalCount }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectSlot?.(idx)}
                  aria-label={`Preview artwork ${idx + 1} of ${totalCount}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === activeIndex
                      ? 'w-5 bg-[#183D34]'
                      : 'w-1.5 bg-[#C8BEAC] hover:bg-[#8E8372]'
                  }`}
                />
              ))}
            </div>
          </div>

          <h2 className="mt-2 font-serif text-2xl font-medium leading-tight text-[#183D34] sm:text-[26px]">
            {artwork.title}
          </h2>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4D5A52]">
            <span className="inline-flex items-center gap-1 font-medium text-[#183D34]">
              <Maximize2 className="h-3 w-3 text-[#B89B66]" />
              {artwork.sizeLabel}
            </span>
            <span className="text-[#BDB3A0]">·</span>
            <span className="truncate">{artwork.materialLabel}</span>
          </div>

          <div className="mt-3.5 flex items-baseline gap-2.5 border-y border-[#E5DEC9] py-2.5">
            <span className="font-serif text-2xl font-semibold tabular-nums text-[#183D34]">
              {formatINR(artwork.price)}
            </span>
            {hasDiscount && artwork.originalPrice && (
              <>
                <span className="text-sm text-[#748078] line-through tabular-nums">
                  {formatINR(artwork.originalPrice)}
                </span>
                <span className="ml-auto rounded-[2px] bg-[#E8F1EC] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#28594B]">
                  Save{' '}
                  {Math.round(
                    ((artwork.originalPrice - artwork.price) / artwork.originalPrice) * 100
                  )}
                  %
                </span>
              </>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Link
              href={viewHref}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[3px] border border-[#183D34]/35 bg-white px-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#183D34] transition-colors hover:border-[#183D34] hover:bg-[#F7F2E7]"
            >
              <span>View Artwork</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => void handleAddToCart()}
              disabled={adding}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[3px] bg-[#183D34] px-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#F7F2E7] transition-colors hover:bg-[#102C25] disabled:opacity-70"
            >
              {adding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : justAdded ? (
                <Check className="h-3.5 w-3.5 text-[#8FA89B]" />
              ) : (
                <ShoppingBag className="h-3.5 w-3.5" />
              )}
              <span>{adding ? 'Adding...' : justAdded ? 'Added' : 'Add to Cart'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
