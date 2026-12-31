'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge } from '@/components/ui/primitives';
import {
  cn,
  formatINR,
  getCanvasArtworkImageUrl,
  getCanvasCategoryLabel,
  isRollerBlindProduct,
  resolveProductPrice,
} from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Product } from '@/types';

export function ProductCard({ product }: { product: Product }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [hoverLoaded, setHoverLoaded] = useState(false);
  const user = useStoryArtStore((s) => s.user);
  const wishlistIds = useStoryArtStore((s) => s.wishlistIds);
  const toggleWishlist = useStoryArtStore((s) => s.toggleWishlist);
  const addToCart = useStoryArtStore((s) => s.addToCart);
  const setQuickViewProduct = useStoryArtStore((s) => s.setQuickViewProduct);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const isWishlisted = wishlistIds.includes(product._id);
  const primaryImage = getCanvasArtworkImageUrl(product.slug, product.images[0]?.url);
  const secondaryImageUrl = product.images[1]?.url
    ? getCanvasArtworkImageUrl(product.slug, product.images[1].url)
    : null;
  const { sellingPrice: activePrice, originalPrice, hasDiscount } = resolveProductPrice(
    product.basePrice,
    product.discountPrice
  );
  const isLandscape = product.orientation === 'landscape';
  const cardBadgeClass =
    'px-1.5 py-0.5 text-[8px] font-semibold leading-tight tracking-[0.08em] shadow-xs sm:px-2.5 sm:text-[10px] sm:tracking-[0.12em]';

  const defaultVariant = product.variants[0];
  const totalAvailable =
    product.productType === 'digital'
      ? 999
      : product.variants.reduce((sum, v) => sum + (v.availableStock || 0), 0);

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      pushToast({
        title: 'Sign in required',
        description: 'Please sign in to add canvas art to your bag.',
        variant: 'default',
      });
      router.push(`/login?redirect=${encodeURIComponent(`/product/${product.slug}`)}`);
      return;
    }
    if (totalAvailable <= 0) return;
    setAdding(true);
    await addToCart({
      productId: product._id,
      variantId: defaultVariant?._id,
      quantity: 1,
    });
    setAdding(false);
  };

  const handleWishlistClick = () => {
    if (!user) {
      void toggleWishlist(product._id);
      router.push(`/login?redirect=${encodeURIComponent(`/product/${product.slug}`)}`);
      return;
    }
    void toggleWishlist(product._id);
  };

  return (
    <article
      onMouseEnter={() => setHoverLoaded(true)}
      onFocus={() => setHoverLoaded(true)}
      className="group flex h-full flex-col overflow-hidden rounded-[3px] border border-[#DFD6C5] bg-white shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-brown/30 hover:shadow-elevated"
    >
      {/* Framed Gallery Artwork Plate */}
      <div className="p-1.5 pb-0 sm:p-3 sm:pb-0">
        <div
          className={cn(
            'relative aspect-[4/5] w-full overflow-hidden rounded-[2px] ring-1 ring-inset ring-[#E3D9C7]',
            isLandscape ? 'bg-[#EFE8D8]' : 'bg-[#F4EEE2]'
          )}
        >
          <Link
            href={`/product/${product.slug}`}
            aria-label={`View ${product.title} at Story Art Studio`}
            className="relative block h-full w-full"
          >
            <SafeImage
              src={primaryImage}
              fallbackSeed={product.slug || product.title}
              alt={`${product.title} — ${
                isRollerBlindProduct(product)
                  ? 'Designer Printed Roller Blind'
                  : 'Unframed Gallery-Wrapped Canvas Art'
              } by Story Art Studio`}
              width={800}
              height={1000}
              loading="lazy"
              decoding="async"
              className={cn(
                'h-full w-full object-center transition-all duration-700 ease-out group-hover:scale-[1.035]',
                secondaryImageUrl && hoverLoaded && 'group-hover:opacity-0',
                isLandscape
                  ? 'object-contain p-2 drop-shadow-[0_12px_20px_rgba(24,61,52,0.16)] sm:p-4'
                  : 'object-cover'
              )}
            />
            {secondaryImageUrl && hoverLoaded && (
              <SafeImage
                src={secondaryImageUrl}
                fallbackSeed={`${product.slug}-alt`}
                alt={`${product.title} styled interior studio preview — Story Art Studio`}
                width={800}
                height={1000}
                loading="lazy"
                decoding="async"
                aria-hidden="true"
                className={cn(
                  'absolute inset-0 h-full w-full object-center opacity-0 transition-all duration-700 ease-out group-hover:scale-[1.035] group-hover:opacity-100',
                  isLandscape
                    ? 'object-contain p-2 drop-shadow-[0_12px_20px_rgba(24,61,52,0.16)] sm:p-4'
                    : 'object-cover'
                )}
              />
            )}
          </Link>

          {/* Badges */}
          <div className="pointer-events-none absolute left-1.5 top-1.5 right-9 flex flex-wrap gap-1 sm:left-2.5 sm:top-2.5 sm:right-12 sm:gap-1.5">
            {product.isLimitedEdition && (
              <Badge variant="default" className={cardBadgeClass}>
                Limited Edition
              </Badge>
            )}
            {product.isBestseller && !product.isLimitedEdition && (
              <Badge variant="terracotta" className={cardBadgeClass}>
                Bestseller
              </Badge>
            )}
            {product.isNewArrival && !product.isBestseller && !product.isLimitedEdition && (
              <Badge
                variant="sage"
                className={cn('border-[#D8CEBC] bg-[#FAF6EE]/95 text-brown', cardBadgeClass)}
              >
                New
              </Badge>
            )}
          </div>

          {/* Wishlist Heart */}
          <button
            type="button"
            onClick={handleWishlistClick}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-[#DBD2C1]/90 bg-[#FAF6EE]/95 text-brown shadow-xs backdrop-blur-xs transition-[background-color,transform] hover:bg-white active:scale-90 sm:right-2.5 sm:top-2.5 sm:h-9 sm:w-9"
          >
            <Heart
              className={cn(
                'h-3.5 w-3.5 transition-colors sm:h-4 sm:w-4',
                isWishlisted ? 'fill-terracotta text-terracotta' : 'text-brown'
              )}
            />
          </button>

          {/* Quick Actions Bar on Hover (Desktop) */}
          <div className="absolute inset-x-2 bottom-2 hidden translate-y-2 items-center gap-1.5 opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 lg:flex">
            <button
              type="button"
              onClick={() => setQuickViewProduct(product)}
              className="flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-[#D8CDBD] bg-[#FAF6EE]/95 px-2.5 text-[10.5px] font-semibold uppercase tracking-wider text-brown shadow-sm backdrop-blur-xs hover:bg-white"
            >
              <Eye className="h-3.5 w-3.5" />
              Quick View
            </button>
            <button
              type="button"
              disabled={adding || totalAvailable <= 0}
              onClick={handleQuickAdd}
              className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[2px] bg-brown/95 px-2.5 text-[10.5px] font-semibold uppercase tracking-wider text-ivory shadow-sm backdrop-blur-xs hover:bg-brown-deep disabled:opacity-50"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              {totalAvailable <= 0 ? 'Sold Out' : adding ? 'Adding...' : 'Add to Bag'}
            </button>
          </div>
        </div>
      </div>

      {/* Product Card Body */}
      <div className="flex flex-1 flex-col px-2 pb-2 pt-1.5 sm:px-3.5 sm:pb-3.5 sm:pt-3">
        <div className="flex min-h-[1rem] items-center justify-between gap-1.5 text-[9px] font-medium uppercase tracking-[0.08em] text-brown-muted sm:gap-2 sm:text-[10.5px] sm:tracking-[0.13em]">
          <span className="truncate">
            {typeof product.category === 'object'
              ? getCanvasCategoryLabel(product.category.slug, product.category.name)
              : 'Canvas Art'}
          </span>
          <span className="hidden shrink-0 sm:inline">
            {isRollerBlindProduct(product) ? 'Roller Blind' : 'Gallery Wrap'}
          </span>
        </div>

        <Link
          href={`/product/${product.slug}`}
          className="mt-1 line-clamp-2 min-h-[2.15rem] font-serif text-[14px] font-medium leading-[1.2] text-brown transition-colors hover:text-terracotta sm:mt-1.5 sm:min-h-[3.0rem] sm:text-[20px] sm:leading-[1.24]"
        >
          {product.title}
        </Link>

        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-1.5 gap-y-0.5 border-t border-border/55 pt-2 sm:gap-x-2 sm:pt-3">
          <div className="flex items-baseline gap-1 sm:gap-2">
            <span className="text-[13px] font-semibold tabular-nums text-brown sm:text-[15px]">
              {formatINR(activePrice)}
            </span>
            {hasDiscount && originalPrice !== null && (
              <span className="text-[10px] text-brown-soft line-through tabular-nums sm:text-xs">
                {formatINR(originalPrice)}
              </span>
            )}
          </div>
          <span
            className={cn(
              'text-[9.5px] font-medium sm:text-[11px]',
              totalAvailable > 0 ? 'text-terracotta' : 'text-[#9E4747]'
            )}
          >
            {totalAvailable > 0 ? (
              <>
                <span className="sm:hidden">In stock</span>
                <span className="hidden sm:inline">{totalAvailable} in stock</span>
              </>
            ) : (
              <>
                <span className="sm:hidden">Sold out</span>
                <span className="hidden sm:inline">Out of stock</span>
              </>
            )}
          </span>
        </div>

        {/* Mobile & Tablet Touch-Friendly Action Row */}
        <div className="mt-2 flex items-center gap-1 sm:mt-3 sm:gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            aria-label={`Quick view ${product.title}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-border bg-ivory/70 text-brown hover:bg-champagne/40 sm:h-10 sm:w-10"
          >
            <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
          <button
            type="button"
            disabled={adding || totalAvailable <= 0}
            onClick={handleQuickAdd}
            className="flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-[2px] border border-brown/30 px-1.5 text-[10px] font-semibold uppercase tracking-wider text-brown hover:bg-champagne/40 disabled:opacity-50 sm:h-10 sm:gap-1.5 sm:px-2 sm:text-[11px]"
          >
            <ShoppingBag className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
            <span className="truncate sm:hidden">
              {totalAvailable <= 0 ? 'Out' : adding ? '...' : 'Add'}
            </span>
            <span className="hidden truncate sm:inline">
              {totalAvailable <= 0 ? 'Sold Out' : adding ? 'Adding...' : 'Add to Bag'}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}
