'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { Badge } from '@/components/ui/primitives';
import {
  cn,
  formatINR,
  getCanvasArtworkImageUrl,
  getCanvasCategoryLabel,
  isRollerBlindProduct,
} from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Product } from '@/types';

export function ProductCard({ product }: { product: Product }) {
  const [adding, setAdding] = useState(false);
  const wishlistIds = useStoryArtStore((s) => s.wishlistIds);
  const toggleWishlist = useStoryArtStore((s) => s.toggleWishlist);
  const addToCart = useStoryArtStore((s) => s.addToCart);
  const setQuickViewProduct = useStoryArtStore((s) => s.setQuickViewProduct);

  const isWishlisted = wishlistIds.includes(product._id);
  const primaryImage = getCanvasArtworkImageUrl(product.slug, product.images[0]?.url);
  const secondaryImageUrl = product.images[1]?.url
    ? getCanvasArtworkImageUrl(product.slug, product.images[1].url)
    : null;
  const activePrice = product.discountPrice ?? product.basePrice;
  const hasDiscount = Boolean(product.discountPrice && product.discountPrice < product.basePrice);
  const cardBadgeClass =
    'px-1.5 py-0.5 text-[8.5px] leading-tight tracking-normal sm:px-2.5 sm:text-[10.5px] sm:tracking-wider';

  const defaultVariant = product.variants[0];
  const totalAvailable =
    product.productType === 'digital'
      ? 999
      : product.variants.reduce((sum, v) => sum + (v.availableStock || 0), 0);

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (totalAvailable <= 0) return;
    setAdding(true);
    await addToCart({
      productId: product._id,
      variantId: defaultVariant?._id,
      quantity: 1,
    });
    setAdding(false);
  };

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ duration: 0.25 }}
      className="group flex flex-col overflow-hidden rounded-[2px] border border-border bg-[#FBF9F4] shadow-card transition-shadow hover:shadow-elevated"
    >
      <div
        className={cn(
          'relative aspect-[4/5] overflow-hidden',
          product.orientation === 'landscape' ? 'bg-[#EFE9DC]' : 'bg-ivory'
        )}
      >
        <Link href={`/product/${product.slug}`} className="relative block h-full w-full">
          <img
            src={primaryImage}
            alt={product.title}
            loading="lazy"
            className={cn(
              'h-full w-full transition-all duration-700 ease-out group-hover:scale-105',
              secondaryImageUrl && 'group-hover:opacity-0',
              product.orientation === 'landscape' ? 'object-contain p-2' : 'object-cover'
            )}
          />
          {secondaryImageUrl && (
            <img
              src={secondaryImageUrl}
              alt={`${product.title} studio angle`}
              loading="lazy"
              aria-hidden="true"
              className={cn(
                'absolute inset-0 h-full w-full opacity-0 transition-all duration-700 ease-out group-hover:scale-105 group-hover:opacity-100',
                product.orientation === 'landscape' ? 'object-contain p-2' : 'object-cover'
              )}
            />
          )}
        </Link>

        {/* Badges */}
        <div className="pointer-events-none absolute left-2 right-11 top-2 flex flex-wrap gap-1 sm:left-3 sm:right-14 sm:top-3 sm:gap-1.5">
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
            <Badge variant="sage" className={cn('bg-ivory/95', cardBadgeClass)}>
              New
            </Badge>
          )}
        </div>

        {/* Wishlist Heart */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.82 }}
          onClick={() => void toggleWishlist(product._id)}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-white/95 text-brown backdrop-blur-xs transition-colors hover:bg-white sm:right-3 sm:top-3 sm:h-9 sm:w-9"
        >
          <Heart
            className={cn(
              'h-4 w-4 transition-colors',
              isWishlisted ? 'fill-terracotta text-terracotta' : 'text-brown'
            )}
          />
        </motion.button>

        {/* Quick Actions Bar on Hover (Desktop) */}
        <div className="absolute inset-x-3 bottom-3 flex translate-y-2 items-center gap-2 opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            className="flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-border bg-white/95 px-3 text-[11px] font-medium uppercase tracking-wider text-brown backdrop-blur-xs hover:bg-champagne"
          >
            <Eye className="h-3.5 w-3.5" />
            Quick View
          </button>
          <button
            type="button"
            disabled={adding || totalAvailable <= 0}
            onClick={handleQuickAdd}
            className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[2px] bg-brown/95 px-3 text-[11px] font-medium uppercase tracking-wider text-white backdrop-blur-xs hover:bg-brown disabled:opacity-50"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {totalAvailable <= 0 ? 'Sold Out' : adding ? 'Adding...' : 'Add to Bag'}
          </button>
        </div>
      </div>

      {/* Product Card Body */}
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-brown-muted sm:text-[11px]">
          <span className="truncate">
            {typeof product.category === 'object'
              ? getCanvasCategoryLabel(product.category.slug, product.category.name)
              : 'Canvas Art'}
          </span>
          <span className="shrink-0">
            {isRollerBlindProduct(product) ? 'Roller Blind' : 'Gallery Wrap'}
          </span>
        </div>

        <Link
          href={`/product/${product.slug}`}
          className="mt-1.5 line-clamp-2 font-serif text-base font-medium leading-snug text-brown hover:text-terracotta sm:text-lg"
        >
          {product.title}
        </Link>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-2.5 sm:pt-3">
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="text-sm font-semibold tabular-nums text-brown sm:text-base">
              {formatINR(activePrice)}
            </span>
            {hasDiscount && (
              <span className="text-[11px] text-brown-soft line-through tabular-nums sm:text-xs">
                {formatINR(product.basePrice)}
              </span>
            )}
          </div>
          <span
            className={cn(
              'text-[10px] font-medium sm:text-[11px]',
              totalAvailable > 0 ? 'text-terracotta' : 'text-[#9E4747]'
            )}
          >
            {totalAvailable > 0
              ? `${totalAvailable} in stock`
              : 'Out of stock'}
          </span>
        </div>

        {/* Mobile & Tablet Touch-Friendly Action Row */}
        <div className="mt-3 flex items-center gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            aria-label={`Quick view ${product.title}`}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] border border-border bg-ivory/70 text-brown hover:bg-champagne/40"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={adding || totalAvailable <= 0}
            onClick={handleQuickAdd}
            className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[2px] border border-brown/30 px-2 text-[11px] font-medium uppercase tracking-wider text-brown hover:bg-champagne/40 disabled:opacity-50"
          >
            <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {totalAvailable <= 0 ? 'Sold Out' : adding ? 'Adding...' : 'Add to Bag'}
            </span>
          </button>
        </div>
      </div>
    </motion.article>
  );
}
