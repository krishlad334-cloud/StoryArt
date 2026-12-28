'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ScrollProgressHairline } from '@/components/home/AnimatedHeroExhibition';
import { ScrollAnimationController } from '@/components/gallery3d/ScrollAnimationController';
import { ProductCard } from '@/components/shop/ProductCard';
import { SafeImage } from '@/components/ui/SafeImage';
import { Button, SectionHeading } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import {
  formatINR,
  getCanvasArtworkImageUrl,
  isRollerBlindProduct,
} from '@/lib/utils';
import type {
  Auction,
  Category,
  HomepageSection,
  Product,
} from '@/types';

export interface HomepagePayload {
  sections: HomepageSection[];
  categories: Category[];
  featured: Product[];
  bestsellers: Product[];
  newArrivals: Product[];
  limitedEdition?: Product[];
  canvasCollection?: Product[];
  rollerBlinds?: Product[];
  liveAuctions: Auction[];
}

const RETRY_DELAYS_MS = [2000, 3500, 5000, 7500];

const FALLBACK_CATALOG_PREVIEW = [
  {
    title: 'Abstract Golden Horizon',
    slug: 'abstract-golden-horizon',
    category: 'Abstract Collection',
    description: 'Impasto gold leaf, charcoal & warm ivory linen canvas print.',
    image: '/images/showcase/gold-abstract-horizon.jpg',
    price: 2499,
    compareAtPrice: 3499,
  },
  {
    title: 'Onyx & Gold Leaf Horizon',
    slug: 'onyx-gold-abstract-flow',
    category: 'Luxury Canvas Collection',
    description: 'Sculptural mineral waves with brushed metallic gold veins.',
    image: '/images/showcase/portrait-gold-onyx-wave.jpg',
    price: 4950,
    compareAtPrice: 5990,
  },
  {
    title: 'Alpine Lake & Pine Reflection',
    slug: 'alpine-lake-reflection',
    category: 'Nature Collection',
    description: 'Sun-dappled mountain peaks reflected over calm evergreen water.',
    image: '/images/showcase/alpine-lake-reflection.jpg',
    price: 3690,
    compareAtPrice: 4490,
  },
  {
    title: 'Bauhaus Terracotta & Gold Orbit',
    slug: 'bauhaus-terracotta-circles',
    category: 'Modern Art',
    description: 'Architectural geometry in warm burnt sienna, charcoal & gold.',
    image: '/images/showcase/bauhaus-terracotta-circles.jpg',
    price: 3290,
    compareAtPrice: 3990,
  },
];

export function HomepageClient({ initialData }: { initialData: HomepagePayload }) {
  const [data, setData] = useState<HomepagePayload>(initialData);
  const rootRef = useRef<HTMLDivElement>(null);

  // Hydrate dynamic homepage data when initial SSR payload was empty
  useEffect(() => {
    if (initialData.categories.length > 0 && initialData.newArrivals.length > 0) {
      return undefined;
    }
    let active = true;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const loadHomepage = async (attempt = 0) => {
      try {
        const res = await apiFetch<HomepagePayload>('/homepage');
        if (active && res.data) {
          setData(res.data);
        }
      } catch {
        if (active && attempt < RETRY_DELAYS_MS.length) {
          timerId = setTimeout(() => void loadHomepage(attempt + 1), RETRY_DELAYS_MS[attempt]);
        }
      }
    };

    void loadHomepage();
    return () => {
      active = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [initialData.categories.length, initialData.newArrivals.length]);

  const showcaseProducts = useMemo(() => {
    const merged = [
      ...(data.bestsellers || []),
      ...(data.featured || []),
      ...(data.limitedEdition || []),
      ...(data.canvasCollection || []),
      ...(data.newArrivals || []),
    ];
    const seen = new Set<string>();
    const filtered: Product[] = [];
    for (const p of merged) {
      if (!p || seen.has(p._id) || isRollerBlindProduct(p)) continue;
      seen.add(p._id);
      filtered.push(p);
      if (filtered.length >= 8) break;
    }
    return filtered;
  }, [
    data.bestsellers,
    data.canvasCollection,
    data.featured,
    data.limitedEdition,
    data.newArrivals,
  ]);

  return (
    <div ref={rootRef}>
      <ScrollProgressHairline />

      {/* Full-Screen 4-Scene Continuous 3D Canvas Art Gallery Experience */}
      <ScrollAnimationController homepageData={data} />

      {/* Clean Curated Shop Artwork Section Flowing Naturally After Scene 4 */}
      <section
        id="featured-collections"
        aria-label="Shop Canvas Artwork Collection"
        className="scroll-mt-20 border-t border-border bg-ivory py-16 sm:scroll-mt-24 sm:py-24"
      >
        <div className="gallery-container">
          <SectionHeading
            eyebrow="Curated Collection"
            title="Shop Canvas Artwork"
            subtitle="Museum-grade canvas prints crafted to complement warm, sunlit interiors."
            align="left"
            action={
              <div className="flex flex-wrap gap-2.5">
                <Link href="/collections">
                  <Button variant="outline" size="sm">
                    Explore Collections
                  </Button>
                </Link>
                <Link href="/shop">
                  <Button size="sm" className="gap-1.5">
                    <span>Shop All Artwork</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            }
          />

          {showcaseProducts.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {showcaseProducts.map((product) => (
                <div key={product._id} className="h-full">
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {FALLBACK_CATALOG_PREVIEW.map((artwork) => (
                <Link
                  key={artwork.slug}
                  href={`/shop?search=${encodeURIComponent(artwork.title)}`}
                  className="group flex h-full flex-col overflow-hidden rounded-[3px] border border-[#DFD6C5] bg-white shadow-card transition-all duration-300 hover:border-brown/30 hover:shadow-elevated"
                >
                  <div className="p-2.5 pb-0 sm:p-3 sm:pb-0">
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2px] bg-[#F4EEE2] ring-1 ring-inset ring-[#E3D9C7]">
                      <SafeImage
                        src={artwork.image}
                        fallbackSrc={getCanvasArtworkImageUrl(artwork.slug, artwork.image)}
                        alt={`${artwork.title} — Story Art Studio Canvas Artwork`}
                        width={600}
                        height={450}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
                        {artwork.category}
                      </p>
                      <h3 className="mt-1 font-serif text-lg font-medium text-brown group-hover:text-terracotta">
                        {artwork.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-brown-muted">
                        {artwork.description}
                      </p>
                    </div>
                    <div className="mt-4 flex items-baseline gap-2 border-t border-border/70 pt-3">
                      <span className="font-serif text-lg font-semibold tabular-nums text-brown">
                        {formatINR(artwork.price)}
                      </span>
                      <span className="text-xs text-brown-soft line-through tabular-nums">
                        {formatINR(artwork.compareAtPrice)}
                      </span>
                    </div>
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
