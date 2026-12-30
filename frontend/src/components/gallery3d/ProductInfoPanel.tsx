'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  ImageOff,
  Loader2,
  Maximize2,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { formatINR } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import type { FeaturedCanvasProduct, ShowcaseArtwork } from './types';

interface ProductInfoPanelProps {
  product?: FeaturedCanvasProduct | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  /** Optional legacy showcase props kept compatible if referenced by future scroll stages */
  artwork?: ShowcaseArtwork;
  activeIndex?: number;
  totalCount?: number;
  visible?: boolean;
  onSelectSlot?: (index: number) => void;
}

/**
 * Floating luxury product information panel anchored on the right side of the living room.
 * Displays real database product fields and connects directly to View Product & Add to Cart.
 */
export function ProductInfoPanel({
  product,
  loading = false,
  error = null,
  onRetry,
  artwork,
  activeIndex = 0,
  totalCount = 1,
  visible = true,
}: ProductInfoPanelProps) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);

  const user = useStoryArtStore((s) => s.user);
  const addToCart = useStoryArtStore((s) => s.addToCart);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  // Normalize either Phase 3/4 FeaturedCanvasProduct or legacy ShowcaseArtwork prop
  const resolvedProduct: FeaturedCanvasProduct | null =
    product !== undefined
      ? product
      : artwork
        ? {
            id: artwork.productId || '',
            variantId: artwork.variantId,
            slug: artwork.slug,
            title: artwork.title,
            categoryLabel: artwork.categoryLabel || null,
            shortDescription: null,
            dimensionsLabel: artwork.sizeLabel || null,
            materialLabel: artwork.materialLabel || null,
            sellingPrice: Number.isFinite(artwork.price) && artwork.price > 0 ? artwork.price : null,
            originalPrice:
              artwork.originalPrice && artwork.originalPrice > artwork.price
                ? artwork.originalPrice
                : null,
            imageUrl: artwork.imageUrl || null,
            fallbackImageUrl: artwork.fallbackUrl,
            hasProductImage: Boolean(artwork.imageUrl),
            inStock: artwork.inStock,
            availableStock: artwork.inStock ? 1 : 0,
            orientation: artwork.orientation,
          }
        : null;

  useEffect(() => {
    setThumbFailed(false);
    setJustAdded(false);
    setAdding(false);
  }, [resolvedProduct?.id, resolvedProduct?.imageUrl]);

  const panelPositionClass =
    'pointer-events-none absolute inset-x-2.5 bottom-[76px] z-30 transition-opacity duration-200 ease-out min-[480px]:inset-x-auto min-[480px]:left-1/2 min-[480px]:w-[420px] min-[480px]:-translate-x-1/2 md:left-auto md:translate-x-0 md:bottom-[76px] md:right-[88px] md:w-[308px] lg:bottom-6 lg:right-24 lg:w-[336px] xl:right-28';

  if (!visible) {
    return null;
  }

  if (loading && !resolvedProduct) {
    return (
      <aside
        data-testid="product-info-panel-loading"
        aria-label="Loading featured canvas details"
        className={panelPositionClass}
      >
        <div className="pointer-events-auto w-full rounded-[4px] border border-[#D8CEBC]/90 bg-[#FBF8F1]/95 p-4 shadow-[0_24px_60px_-15px_rgba(16,44,37,0.2)] backdrop-blur-md md:w-[304px] lg:w-[336px] md:p-5">
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 shrink-0 animate-pulse rounded-[3px] bg-[#E5DEC9]" />
            <div className="flex-1 space-y-2">
              <div className="h-2.5 w-20 animate-pulse rounded bg-[#E5DEC9]" />
              <div className="h-5 w-full animate-pulse rounded bg-[#E5DEC9]" />
            </div>
          </div>
          <div className="mt-4 h-4 w-28 animate-pulse rounded bg-[#E5DEC9]" />
          <div className="mt-4 h-9 w-24 animate-pulse rounded bg-[#E5DEC9]" />
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="h-10 animate-pulse rounded-[3px] bg-[#E5DEC9]" />
            <div className="h-10 animate-pulse rounded-[3px] bg-[#D4DDD7]" />
          </div>
        </div>
      </aside>
    );
  }

  if (error && !resolvedProduct) {
    return (
      <aside
        data-testid="product-info-panel-error"
        aria-label="Catalog error notice"
        className={panelPositionClass}
      >
        <div className="pointer-events-auto w-full rounded-[4px] border border-[#D8CEBC]/90 bg-[#FBF8F1]/95 p-4 shadow-[0_24px_60px_-15px_rgba(16,44,37,0.22)] backdrop-blur-md md:w-[304px] lg:w-[336px] md:p-5">
          <div className="flex items-start gap-2.5 text-[#8E3535]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em]">
                Catalog Temporarily Unavailable
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#4D5A52]">{error}</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[3px] border border-[#183D34]/35 bg-white px-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#183D34] transition-colors hover:bg-[#F7F2E7]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            )}
            <Link
              href="/shop"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[3px] bg-[#183D34] px-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#F7F2E7] transition-colors hover:bg-[#102C25]"
            >
              <span>Browse Shop</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </aside>
    );
  }

  if (!resolvedProduct) {
    return (
      <aside
        data-testid="product-info-panel-empty"
        aria-label="No featured artwork available"
        className={panelPositionClass}
      >
        <div className="pointer-events-auto w-full rounded-[4px] border border-[#D8CEBC]/90 bg-[#FBF8F1]/95 p-4 shadow-[0_24px_60px_-15px_rgba(16,44,37,0.22)] backdrop-blur-md md:w-[304px] lg:w-[336px] md:p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#28594B]">
            Story Art Gallery
          </p>
          <h2 className="mt-1.5 font-serif text-xl font-medium text-[#183D34]">
            No Published Canvas Artworks
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#4D5A52]">
            Explore our catalog to browse available canvas collections.
          </p>
          <Link
            href="/shop"
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[3px] bg-[#183D34] px-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#F7F2E7] transition-colors hover:bg-[#102C25]"
          >
            <span>Explore Catalog</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </aside>
    );
  }

  const viewHref = `/product/${resolvedProduct.slug}`;
  const hasValidPrice =
    resolvedProduct.sellingPrice !== null &&
    Number.isFinite(resolvedProduct.sellingPrice) &&
    resolvedProduct.sellingPrice > 0;
  const hasOriginalPrice = Boolean(
    hasValidPrice &&
      resolvedProduct.originalPrice !== null &&
      resolvedProduct.originalPrice > (resolvedProduct.sellingPrice || 0)
  );
  const canAddToCart = Boolean(
    resolvedProduct.id && resolvedProduct.inStock && hasValidPrice
  );

  const handleAddToCart = async () => {
    if (!canAddToCart || adding) return;

    if (!user) {
      pushToast({
        title: 'Sign in required',
        description: `Sign in to add "${resolvedProduct.title}" to your gallery bag.`,
        variant: 'default',
      });
      router.push(`/login?redirect=${encodeURIComponent(viewHref)}`);
      return;
    }

    setAdding(true);
    const ok = await addToCart({
      productId: resolvedProduct.id,
      variantId: resolvedProduct.variantId,
      quantity: 1,
    });
    setAdding(false);
    if (ok) {
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1800);
    }
  };

  return (
    <aside
      data-testid="product-info-panel"
      aria-label={`Featured canvas artwork: ${resolvedProduct.title}`}
      className={panelPositionClass}
    >
      <div className="pointer-events-auto w-full rounded-[6px] border border-[#D8CEBC]/95 bg-[#FBF8F1]/95 px-2.5 py-2 shadow-[0_14px_38px_-10px_rgba(16,44,37,0.22)] backdrop-blur-md min-[380px]:px-3 min-[380px]:py-2.5 md:rounded-[4px] md:p-4 md:shadow-[0_24px_60px_-15px_rgba(16,44,37,0.22)] lg:p-5">
        <div className="flex items-center justify-between gap-2.5 md:flex-col md:items-stretch md:gap-0">
          {/* Top Row: Thumbnail Preview + Category + Availability + Title (plus concise mobile dimension) */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 md:order-1 md:flex-none md:items-start md:gap-3">
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[3px] bg-[#EFE8DC] ring-1 ring-inset ring-[#DFD6C5] min-[380px]:h-12 min-[380px]:w-12 md:h-16 md:w-16 md:rounded-[2px]">
              {resolvedProduct.imageUrl && !thumbFailed ? (
                <SafeImage
                  src={resolvedProduct.imageUrl}
                  fallbackSrc={resolvedProduct.fallbackImageUrl}
                  alt={`${resolvedProduct.title} preview`}
                  width={128}
                  height={128}
                  onError={() => setThumbFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[#748078]">
                  <ImageOff className="h-4 w-4" aria-label="Image unavailable" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 md:justify-between md:gap-2">
                {resolvedProduct.categoryLabel ? (
                  <span className="truncate text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#28594B] md:text-[10px] md:tracking-[0.16em]">
                    {resolvedProduct.categoryLabel}
                    {totalCount > 1
                      ? ` · ${String(activeIndex + 1).padStart(2, '0')}/${String(totalCount).padStart(2, '0')}`
                      : ''}
                  </span>
                ) : (
                  <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#28594B] md:text-[10px] md:tracking-[0.16em]">
                    Featured Canvas
                    {totalCount > 1
                      ? ` · ${String(activeIndex + 1).padStart(2, '0')}/${String(totalCount).padStart(2, '0')}`
                      : ''}
                  </span>
                )}

                <span
                  className={`shrink-0 rounded-[2px] px-1.5 py-[1px] text-[8.5px] font-semibold uppercase tracking-wider md:py-0.5 md:text-[9.5px] ${
                    resolvedProduct.inStock
                      ? 'bg-[#E8F1EC] text-[#28594B]'
                      : 'bg-[#F8E4E4] text-[#8E3535]'
                  }`}
                >
                  {resolvedProduct.inStock ? 'In Stock' : 'Out of Stock'}
                </span>
              </div>

              <h2 className="mt-0.5 line-clamp-1 font-serif text-[15px] font-medium leading-[1.16] text-[#183D34] min-[380px]:text-[16px] md:mt-1 md:line-clamp-2 md:text-[23px] md:leading-[1.18]">
                {resolvedProduct.title}
              </h2>

              {(resolvedProduct.dimensionsLabel || resolvedProduct.materialLabel) && (
                <p className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] text-[#4D5A52] md:hidden">
                  {resolvedProduct.dimensionsLabel && (
                    <Maximize2 className="h-2.5 w-2.5 shrink-0 text-[#B89B66]" />
                  )}
                  <span className="truncate font-medium text-[#183D34]">
                    {resolvedProduct.dimensionsLabel || resolvedProduct.materialLabel}
                  </span>
                </p>
              )}
            </div>
          </div>

          {/* Desktop Dimensions & Material Strip */}
          {(resolvedProduct.dimensionsLabel || resolvedProduct.materialLabel) && (
            <div className="hidden md:order-2 md:mt-3 md:flex md:flex-wrap md:items-center md:gap-x-2.5 md:gap-y-0.5 md:text-xs md:text-[#4D5A52]">
              {resolvedProduct.dimensionsLabel && (
                <span className="inline-flex items-center gap-1 font-medium text-[#183D34]">
                  <Maximize2 className="h-3 w-3 shrink-0 text-[#B89B66]" />
                  <span>{resolvedProduct.dimensionsLabel}</span>
                </span>
              )}
              {resolvedProduct.dimensionsLabel && resolvedProduct.materialLabel && (
                <span className="text-[#C7BCA8]" aria-hidden="true">
                  ·
                </span>
              )}
              {resolvedProduct.materialLabel && (
                <span className="truncate">{resolvedProduct.materialLabel}</span>
              )}
            </div>
          )}

          {/* Selling & Original Price in INR */}
          <div className="shrink-0 text-right md:order-3 md:mt-3 md:flex md:w-full md:items-baseline md:gap-2.5 md:border-y md:border-[#E5DEC9] md:py-2.5 md:text-left">
            {hasValidPrice && resolvedProduct.sellingPrice !== null ? (
              <>
                <span className="font-serif text-[17px] font-semibold leading-none tabular-nums text-[#183D34] min-[380px]:text-[19px] md:text-2xl">
                  {formatINR(resolvedProduct.sellingPrice)}
                </span>
                {hasOriginalPrice && resolvedProduct.originalPrice && (
                  <>
                    <span className="block text-[10.5px] text-[#748078] line-through tabular-nums md:inline md:text-sm">
                      {formatINR(resolvedProduct.originalPrice)}
                    </span>
                    <span className="hidden rounded-[2px] bg-[#E8F1EC] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#28594B] md:ml-auto md:inline-block">
                      Save{' '}
                      {Math.round(
                        ((resolvedProduct.originalPrice - resolvedProduct.sellingPrice) /
                          resolvedProduct.originalPrice) *
                          100
                      )}
                      %
                    </span>
                  </>
                )}
              </>
            ) : (
              <span className="text-xs font-medium text-[#748078] md:text-sm">
                Price unavailable
              </span>
            )}
          </div>
        </div>

        {/* Actions: View Product & Add to Cart */}
        <div className="mt-2 grid grid-cols-2 gap-1.5 min-[380px]:gap-2 md:mt-3.5 md:gap-2.5">
          <Link
            href={viewHref}
            className="inline-flex h-8 min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-[3px] border border-[#183D34]/35 bg-white px-2 text-[10px] font-semibold uppercase tracking-[0.04em] text-[#183D34] transition-colors hover:border-[#183D34] hover:bg-[#F7F2E7] md:h-10 md:px-2.5 md:text-[11px] md:tracking-[0.07em]"
          >
            <span className="truncate">View Product</span>
            <ArrowUpRight className="h-3 w-3 shrink-0 md:h-3.5 md:w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => void handleAddToCart()}
            disabled={!canAddToCart || adding}
            className="inline-flex h-8 min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-[3px] bg-[#183D34] px-2 text-[10px] font-semibold uppercase tracking-[0.04em] text-[#F7F2E7] transition-colors hover:bg-[#102C25] disabled:cursor-not-allowed disabled:opacity-55 md:h-10 md:gap-1.5 md:px-2.5 md:text-[11px] md:tracking-[0.07em]"
          >
            {adding ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin md:h-3.5 md:w-3.5" />
            ) : justAdded ? (
              <Check className="h-3 w-3 shrink-0 text-[#8FA89B] md:h-3.5 md:w-3.5" />
            ) : (
              <ShoppingBag className="h-3 w-3 shrink-0 md:h-3.5 md:w-3.5" />
            )}
            <span>
              {!resolvedProduct.inStock
                ? 'Out of Stock'
                : !hasValidPrice
                  ? 'Unavailable'
                  : adding
                    ? 'Adding...'
                    : justAdded
                      ? 'Added'
                      : 'Add to Cart'}
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}
