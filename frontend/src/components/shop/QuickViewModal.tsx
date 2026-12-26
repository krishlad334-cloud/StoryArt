'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, X } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button } from '@/components/ui/primitives';
import {
  formatINR,
  getCanvasArtworkImageUrl,
  getCanvasProductDescription,
  getCanvasVariantLabel,
} from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';

export function QuickViewModal() {
  const router = useRouter();
  const product = useStoryArtStore((s) => s.quickViewProduct);
  const setProduct = useStoryArtStore((s) => s.setQuickViewProduct);
  const user = useStoryArtStore((s) => s.user);
  const addToCart = useStoryArtStore((s) => s.addToCart);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (product?.variants?.[0]) {
      setSelectedVariantId(product.variants[0]._id);
    } else {
      setSelectedVariantId('');
    }
  }, [product]);

  if (!product) return null;

  const activeVariant =
    product.variants.find((v) => v._id === selectedVariantId) || product.variants[0];
  const price = activeVariant
    ? activeVariant.discountPrice ?? activeVariant.price
    : product.discountPrice ?? product.basePrice;

  const handleAdd = async () => {
    if (!user) {
      pushToast({
        title: 'Sign in required',
        description: 'Please sign in to add canvas art to your bag.',
        variant: 'default',
      });
      const slugTarget = `/product/${product.slug}`;
      setProduct(null);
      router.push(`/login?redirect=${encodeURIComponent(slugTarget)}`);
      return;
    }
    setAdding(true);
    await addToCart({
      productId: product._id,
      variantId: activeVariant?._id,
      quantity: 1,
    });
    setAdding(false);
    setProduct(null);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setProduct(null)}
        className="fixed inset-0 z-[80] flex items-center justify-center bg-brown/45 p-4 backdrop-blur-xs"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          onClick={(e) => e.stopPropagation()}
          className="relative grid w-full max-w-3xl overflow-hidden rounded-[4px] border border-border bg-white shadow-elevated md:grid-cols-2"
        >
          <button
            type="button"
            onClick={() => setProduct(null)}
            className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-2 text-brown hover:bg-champagne"
            aria-label="Close quick view"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="aspect-square bg-ivory md:aspect-auto">
            <SafeImage
              src={getCanvasArtworkImageUrl(product.slug, product.images[0]?.url)}
              fallbackSeed={product.slug || product.title}
              alt={`${product.title} — Story Art Studio`}
              width={800}
              height={800}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex flex-col p-6 sm:p-8">
            <div className="flex flex-wrap gap-2">
              <Badge variant="champagne">Canvas art</Badge>
              {product.isLimitedEdition && <Badge variant="default">Limited Edition</Badge>}
            </div>

            <h2 className="mt-3 font-serif text-2xl font-medium text-brown sm:text-3xl">
              {product.title}
            </h2>
            <p className="mt-2 text-xl font-semibold tabular-nums text-brown">
              {formatINR(price)}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-brown-muted">
              {getCanvasProductDescription(product.slug, product.shortDescription)}
            </p>

            {product.variants.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-brown">
                  Select Canvas Size
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const selected = variant._id === activeVariant?._id;
                    return (
                      <button
                        key={variant._id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant._id)}
                        className={`inline-flex items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-xs transition-colors ${
                          selected
                            ? 'border-brown bg-champagne/60 font-semibold text-brown'
                            : 'border-border bg-white text-brown-muted hover:border-brown/50'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3 text-terracotta" />}
                        {getCanvasVariantLabel(product.slug, variant.label)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-auto space-y-3 pt-6">
              {product.productType === 'customizable' ? (
                <Link href="/customize" onClick={() => setProduct(null)} className="block">
                  <Button className="w-full">
                    Open Frame Customizer <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <Button onClick={handleAdd} disabled={adding} className="w-full">
                  {adding ? 'Adding to Bag...' : 'Add to Bag'}
                </Button>
              )}

              <Link
                href={`/product/${product.slug}`}
                onClick={() => setProduct(null)}
                className="block text-center text-xs font-medium uppercase tracking-wider text-brown-muted underline-offset-4 hover:text-brown hover:underline"
              >
                View Full Artwork Details
              </Link>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
