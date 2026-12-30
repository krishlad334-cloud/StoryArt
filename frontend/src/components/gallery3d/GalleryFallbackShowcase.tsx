'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ArrowUpRight, Loader2, ShoppingBag, Sparkles } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { formatINR } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import type { Category } from '@/types';
import type { ShowcaseArtwork } from './types';

interface GalleryFallbackShowcaseProps {
  artworks: ShowcaseArtwork[];
  categories?: Category[];
}

/**
 * Lightweight architectural fallback rendered when prefers-reduced-motion is active,
 * WebGL is unavailable, or the visitor toggles reduced 3D mode on low-memory devices.
 */
export function GalleryFallbackShowcase({
  artworks,
  categories = [],
}: GalleryFallbackShowcaseProps) {
  const router = useRouter();
  const [activeIdx, setActiveIdx] = useState(0);
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const user = useStoryArtStore((s) => s.user);
  const addToCart = useStoryArtStore((s) => s.addToCart);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const active = artworks[activeIdx] || artworks[0] || null;
  if (!active) {
    return (
      <div
        data-testid="storyart-3d-fallback-stage"
        className="flex min-h-[70vh] flex-col items-center justify-center bg-ivory px-4 text-center"
      >
        <h1 className="font-serif text-3xl font-medium text-brown sm:text-4xl">
          Story Art Studio
        </h1>
        <p className="mt-2 max-w-md text-sm text-brown-muted">
          No published canvas artworks are currently in the showcase. Visit our catalog to explore available works.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-flex items-center gap-2 rounded-[2px] bg-brown px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-ivory hover:bg-brown-deep"
        >
          Shop Canvas Art <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    );
  }

  const viewHref = active.productId
    ? `/product/${active.slug}`
    : `/shop?search=${encodeURIComponent(active.title)}`;

  const handleAdd = async (item: ShowcaseArtwork) => {
    const target = item.productId
      ? `/product/${item.slug}`
      : `/shop?search=${encodeURIComponent(item.title)}`;
    if (!user) {
      pushToast({ title: 'Sign in required', description: 'Sign in to add artworks to your bag.' });
      router.push(`/login?redirect=${encodeURIComponent(target)}`);
      return;
    }
    if (!item.productId) {
      router.push(target);
      return;
    }
    setAddingKey(item.key);
    await addToCart({ productId: item.productId, variantId: item.variantId, quantity: 1 });
    setAddingKey(null);
  };

  return (
    <div data-testid="storyart-3d-fallback-stage" className="w-full overflow-hidden bg-ivory">
      {/* Scene 1 Opening Living Room Stage */}
      <section className="relative overflow-hidden border-b border-border bg-[#15312A] text-ivory">
        <div className="absolute inset-0">
          <SafeImage
            src="/images/hero-gallery.jpg"
            fallbackSrc="/images/canvas-earth-horizon.jpg"
            alt="Luxury cream living room wall showcasing Story Art Studio unframed canvas art"
            width={1440}
            height={880}
            className="h-full w-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#102C25]/92 via-[#15342C]/75 to-transparent" />
        </div>
        <div className="gallery-container relative z-10 py-20 sm:py-28 lg:py-32">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C8D5CE]">
            <Sparkles className="h-3.5 w-3.5" />
            Story Art Studio · Exhibition Showroom
          </p>
          <h1 className="mt-4 max-w-2xl font-serif text-4xl font-medium leading-[1.06] text-ivory sm:text-6xl">
            Transform Your Walls Into Art
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#E2ECE6]/90 sm:text-base">
            Discover beautiful canvas artwork that brings your living space to life.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="#showcase-spotlight"
              className="inline-flex items-center gap-2 rounded-[2px] bg-ivory px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-brown hover:bg-white"
            >
              Explore Showcase <ArrowRight className="h-3.5 w-3.5" />
            </a>
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 rounded-[2px] border border-ivory/40 px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-ivory hover:bg-white/10"
            >
              Shop All Artwork
            </Link>
          </div>
        </div>
      </section>

      {/* Scene 2 Interactive Canvas Wall Showcase */}
      <section id="showcase-spotlight" className="border-b border-border bg-[#F5EFE3] py-14 sm:py-20">
        <div className="gallery-container grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-[4px] border-8 border-[#2B2118] bg-white shadow-[0_28px_60px_-15px_rgba(24,61,52,0.28)]">
              <div className="aspect-[16/11] w-full overflow-hidden bg-champagne/30">
                <SafeImage
                  src={active.imageUrl}
                  fallbackSrc={active.fallbackUrl}
                  alt={`${active.title} — ${active.sizeLabel} by Story Art Studio`}
                  width={1200}
                  height={825}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {artworks.map((item, idx) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`rounded-[3px] border px-3.5 py-2 text-xs font-medium transition-colors ${
                    idx === activeIdx
                      ? 'border-brown bg-brown text-ivory'
                      : 'border-border bg-white text-brown hover:border-brown/40'
                  }`}
                >
                  0{idx + 1} · {item.title}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-[4px] border border-border bg-white p-6 shadow-card lg:col-span-5 sm:p-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-terracotta">
              {active.categoryLabel}
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium text-brown">{active.title}</h2>
            <p className="mt-2 text-xs text-brown-muted">
              Size: <strong className="text-brown">{active.sizeLabel}</strong> · {active.materialLabel}
            </p>
            <div className="mt-4 flex items-baseline gap-3 border-y border-border/70 py-3">
              <span className="font-serif text-3xl font-semibold tabular-nums text-brown">
                {formatINR(active.price)}
              </span>
              {active.originalPrice && active.originalPrice > active.price && (
                <span className="text-sm text-brown-soft line-through tabular-nums">
                  {formatINR(active.originalPrice)}
                </span>
              )}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Link
                href={viewHref}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-[3px] border border-brown/35 px-4 text-xs font-semibold uppercase tracking-wider text-brown hover:bg-ivory"
              >
                View Artwork <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => void handleAdd(active)}
                disabled={addingKey === active.key}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-[3px] bg-brown px-4 text-xs font-semibold uppercase tracking-wider text-ivory hover:bg-brown-deep"
              >
                {addingKey === active.key ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShoppingBag className="h-3.5 w-3.5" />
                )}
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Scene 3 & 4 Collections + Grand Finale */}
      <section className="border-b border-border bg-white py-14 sm:py-16">
        <div className="gallery-container">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-terracotta">
                Curated Gallery Wing
              </p>
              <h2 className="mt-2 font-serif text-3xl font-medium text-brown sm:text-4xl">
                Art That Defines Your Space
              </h2>
              <p className="mt-2 text-sm text-brown-muted">
                Find the perfect canvas to bring your walls to life.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/collections"
                className="inline-flex items-center gap-2 rounded-[2px] border border-brown/45 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-brown hover:bg-champagne/50"
              >
                Explore Collection
              </Link>
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-[2px] bg-brown px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-ivory hover:bg-brown-deep"
              >
                Shop All Artwork
              </Link>
            </div>
          </div>

          {categories.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {categories.slice(0, 5).map((cat) => (
                <Link
                  key={cat._id}
                  href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="group overflow-hidden rounded-[3px] border border-border bg-ivory/40 shadow-card"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-champagne/30">
                    <SafeImage
                      src={cat.image || '/images/canvas-earth-horizon.jpg'}
                      fallbackSeed={cat.slug || cat.name}
                      alt={`${cat.name} — Story Art Studio`}
                      width={600}
                      height={450}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-3.5">
                    <h3 className="font-serif text-lg font-medium text-brown group-hover:text-terracotta">
                      {cat.name}
                    </h3>
                    {cat.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-brown-muted">{cat.description}</p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
