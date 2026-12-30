'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { Button, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatINR, resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Product } from '@/types';

export default function AccountWishlistPage() {
  const [items, setItems] = useState<Array<{ product: Product; addedAt: string }>>([]);
  const [loading, setLoading] = useState(true);
  const addToCart = useStoryArtStore((s) => s.addToCart);
  const toggleWishlist = useStoryArtStore((s) => s.toggleWishlist);

  useEffect(() => {
    apiFetch<typeof items>('/wishlist')
      .then((res) => setItems(res.data))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const handleRemove = async (productId: string) => {
    await toggleWishlist(productId);
    setItems((prev) => prev.filter((i) => i.product._id !== productId));
  };

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-serif text-3xl font-medium text-brown">Saved Wishlist</h1>
        <p className="mt-1 text-sm text-brown-muted">Artworks curated for your collection.</p>
      </div>

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : items.length === 0 ? (
        <div className="rounded-[4px] border border-border bg-white p-10 text-center">
          <Heart className="mx-auto h-8 w-8 text-terracotta" />
          <p className="mt-3 font-serif text-2xl text-brown">Your wishlist is empty</p>
          <Link href="/shop" className="mt-4 inline-block">
            <Button size="sm">Explore Gallery</Button>
          </Link>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ product }) => (
            <div
              key={product._id}
              className="flex flex-col overflow-hidden rounded-[4px] border border-border bg-white shadow-card"
            >
              <Link href={`/product/${product.slug}`} className="aspect-square overflow-hidden bg-ivory">
                <SafeImage
                  src={resolveImageUrl(product.images[0]?.url, product.slug || product.title)}
                  fallbackSeed={product.slug || product.title}
                  alt={product.title}
                  className="h-full w-full object-cover"
                />
              </Link>
              <div className="flex flex-1 flex-col p-4">
                <Link
                  href={`/product/${product.slug}`}
                  className="font-serif text-lg font-medium text-brown hover:text-terracotta"
                >
                  {product.title}
                </Link>
                <p className="mt-1 text-sm font-semibold tabular-nums text-brown">
                  {formatINR(product.discountPrice ?? product.basePrice)}
                </p>
                <div className="mt-auto flex gap-2 pt-4">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      void addToCart({
                        productId: product._id,
                        variantId: product.variants?.[0]?._id,
                      })
                    }
                  >
                    <ShoppingBag className="h-3.5 w-3.5" /> Add
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleRemove(product._id)}
                    aria-label="Remove from wishlist"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
