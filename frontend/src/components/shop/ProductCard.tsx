'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Eye, Heart, ShoppingBag, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/primitives';
import { cn, formatINR, resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Product } from '@/types';

export function ProductCard({ product }: { product: Product }) {
  const [adding, setAdding] = useState(false);
  const wishlistIds = useStoryArtStore((s) => s.wishlistIds);
  const toggleWishlist = useStoryArtStore((s) => s.toggleWishlist);
  const addToCart = useStoryArtStore((s) => s.addToCart);
  const setQuickViewProduct = useStoryArtStore((s) => s.setQuickViewProduct);

  const isWishlisted = wishlistIds.includes(product._id);
  const primaryImage = product.images[0]?.url;
  const activePrice = product.discountPrice ?? product.basePrice;
  const hasDiscount = Boolean(product.discountPrice && product.discountPrice < product.basePrice);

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
      className="group flex flex-col overflow-hidden rounded-[4px] border border-border/80 bg-white shadow-card transition-shadow hover:shadow-elevated"
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-ivory">
        <Link href={`/product/${product.slug}`} className="block h-full w-full">
          <img
            src={resolveImageUrl(primaryImage)}
            alt={product.images[0]?.alt || product.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        </Link>

        {/* Badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.isLimitedEdition && <Badge variant="default">Limited Edition</Badge>}
          {product.isBestseller && !product.isLimitedEdition && (
            <Badge variant="terracotta">Bestseller</Badge>
          )}
          {product.isNewArrival && !product.isBestseller && !product.isLimitedEdition && (
            <Badge variant="sage">New</Badge>
          )}
          {product.productType === 'digital' && <Badge variant="champagne">Digital Print</Badge>}
        </div>

        {/* Wishlist Heart */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.82 }}
          onClick={() => void toggleWishlist(product._id)}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-border/70 bg-white/90 text-brown backdrop-blur-xs transition-colors hover:bg-white"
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
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-brown-muted">
          <span className="truncate">
            {typeof product.category === 'object' ? product.category.name : 'Gallery Work'}
          </span>
          <span className="shrink-0 capitalize">
            {product.productType === 'customizable' ? (
              <span className="inline-flex items-center gap-1 text-terracotta">
                <Sparkles className="h-3 w-3" /> Custom
              </span>
            ) : (
              product.productType
            )}
          </span>
        </div>

        <Link
          href={`/product/${product.slug}`}
          className="mt-1.5 line-clamp-2 font-serif text-lg font-medium leading-snug text-brown hover:text-terracotta"
        >
          {product.title}
        </Link>

        <div className="mt-auto flex items-center justify-between pt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-semibold tabular-nums text-brown">
              {formatINR(activePrice)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-brown-soft line-through tabular-nums">
                {formatINR(product.basePrice)}
              </span>
            )}
          </div>
          <span
            className={cn(
              'text-[11px] font-medium',
              totalAvailable > 0 ? 'text-[#5C7A52]' : 'text-[#9E4747]'
            )}
          >
            {product.productType === 'digital'
              ? 'Instant File'
              : totalAvailable > 0
              ? `${totalAvailable} in stock`
              : 'Out of stock'}
          </span>
        </div>

        {/* Mobile Touch-Friendly Add Button */}
        <button
          type="button"
          disabled={adding || totalAvailable <= 0}
          onClick={handleQuickAdd}
          className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-[2px] border border-brown/30 text-[11px] font-medium uppercase tracking-wider text-brown hover:bg-champagne/40 lg:hidden"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          {totalAvailable <= 0 ? 'Sold Out' : adding ? 'Adding...' : 'Add to Bag'}
        </button>
      </div>
    </motion.article>
  );
}
