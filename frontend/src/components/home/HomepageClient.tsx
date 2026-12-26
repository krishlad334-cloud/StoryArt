'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import {
  AnimatedHeroExhibition,
  ScrollProgressHairline,
} from '@/components/home/AnimatedHeroExhibition';
import {
  AuctionHighlightSection,
  CustomFramePromoSection,
  SocialGallerySection,
  TestimonialsSection,
  WallArtSection,
  WhyChooseUsSection,
} from '@/components/home/HomepageEditorialSections';
import { ProductCard } from '@/components/shop/ProductCard';
import { SafeImage } from '@/components/ui/SafeImage';
import { Button, SectionHeading } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { STUDIO_FAQS } from '@/lib/siteConfig';
import {
  cn,
  formatINR,
  getCanvasCategoryImageUrl,
  getCanvasCategoryLabel,
  isRollerBlindProduct,
  resolveImageUrl,
} from '@/lib/utils';
import { Auction, Category, HomepageSection, Product } from '@/types';

export interface HomepagePayload {
  sections: HomepageSection[];
  categories: Category[];
  featured: Product[];
  bestsellers: Product[];
  newArrivals: Product[];
  limitedEdition: Product[];
  rollerBlinds?: Product[];
  liveAuctions: Auction[];
}

const DEFAULT_FALLBACK_SECTIONS = [
  { sectionKey: 'hero', sectionType: 'hero', title: 'Canvas art for walls with a story', subtitle: 'Discover expressive, gallery-wrapped canvas prints made for the spaces you love.', content: {} },
  { sectionKey: 'featured_collections', sectionType: 'featured_collections', title: 'Find your kind of canvas', subtitle: 'Thoughtful art, beautiful texture, and colour that feels like home.', content: {} },
  { sectionKey: 'categories', sectionType: 'categories', title: 'Shop canvas by style', subtitle: 'Explore a canvas for every room and mood.', content: {} },
  { sectionKey: 'bestsellers', sectionType: 'bestsellers', title: 'Canvas favourites', subtitle: 'The artworks our community comes back to.', content: {} },
  { sectionKey: 'new_arrivals', sectionType: 'new_arrivals', title: 'Fresh on canvas', subtitle: 'New artwork for a new point of view.', content: {} },
  { sectionKey: 'wall_art', sectionType: 'wall_art', title: 'A little more life on your walls', subtitle: 'Art that brings texture, warmth, and a point of view to everyday spaces.', content: {} },
  { sectionKey: 'auction_highlight', sectionType: 'auction_highlight', title: 'Seven Days Live Auction', subtitle: 'Collector canvas posters and gallery originals open for real-time bidding.', content: {} },
  { sectionKey: 'why_choose_us', sectionType: 'why_choose_us', title: 'Made for everyday living', subtitle: 'Thoughtful materials, rich colour, and a finish made to enjoy for years.', content: {} },
] as HomepageSection[];

const RETRY_DELAYS_MS = [2000, 3500, 5000, 7500];

const FALLBACK_COLLECTION_ITEMS = [
  {
    title: 'Abstract in warm earth tones',
    description: 'Layered texture and soft terracotta for a room that feels grounded.',
    href: '/shop?category=abstract-art',
    image: '/images/impasto-terracotta-oak.jpg',
  },
  {
    title: 'Designer printed roller blinds',
    description: 'Botanical and architectural motifs printed on blackout & linen canvas blinds.',
    href: '/shop?category=roller-blinds',
    image: '/images/roller-blinds/emerald-leaf-trellis-blind.jpg',
  },
  {
    title: 'Linen, sienna & quiet neutrals',
    description: 'Natural colour and tactile canvas artwork for calmer corners.',
    href: '/shop?category=canvas-art',
    image: '/images/canvas-earth-horizon.jpg',
  },
];

const FALLBACK_CATEGORIES: Category[] = [
  ['canvas-art', 'Canvas Art', '/images/canvas-earth-horizon.jpg'],
  ['roller-blinds', 'Roller Blinds', '/images/roller-blinds/emerald-leaf-trellis-blind.jpg'],
  ['abstract-art', 'Abstract Canvas', '/images/impasto-terracotta-oak.jpg'],
  ['wall-art', 'Wall Canvas', '/images/canvas-art/wall-art-living-room.jpg'],
].map(([slug, name, image], index) => ({
  _id: `fallback-category-${slug}`,
  slug,
  name,
  image,
  displayOrder: index + 1,
  isActive: true,
}));

const FALLBACK_ROLLER_BLINDS: FallbackArtwork[] = [
  {
    title: 'Emerald Botanical Leaf Trellis Roller Blind',
    slug: 'emerald-leaf-trellis-roller-blind',
    category: 'Roller Blinds',
    description: 'Symmetrical emerald leaf pattern on blackout coated canvas blind fabric.',
    image: '/images/roller-blinds/emerald-leaf-trellis-blind.jpg',
    price: 2990,
    compareAtPrice: 3490,
    badge: 'Bestseller',
  },
  {
    title: 'Kyoto Sage Ginkgo Fan Roller Blind',
    slug: 'kyoto-sage-ginkgo-fan-roller-blind',
    category: 'Roller Blinds',
    description: 'Soft sage Japanese ginkgo leaf print on light-filtering linen canvas.',
    image: '/images/roller-blinds/sage-ginkgo-fan-blind.jpg',
    price: 3190,
    compareAtPrice: 3690,
    badge: 'New Blind',
  },
  {
    title: 'Terracotta Bauhaus Archway Roller Blind',
    slug: 'terracotta-bauhaus-archway-roller-blind',
    category: 'Roller Blinds',
    description: 'Warm terracotta and pine modernist arch print on blackout window cloth.',
    image: '/images/roller-blinds/terracotta-arch-bauhaus-blind.jpg',
    price: 3390,
    compareAtPrice: 3890,
    badge: 'Signature',
  },
  {
    title: 'Indigo Shibori Leaf Trellis Roller Blind',
    slug: 'indigo-shibori-leaf-roller-blind',
    category: 'Roller Blinds',
    description: 'Indigo botanical ogee repeat fitted with anodized rail and chain clutch.',
    image: '/images/roller-blinds/indigo-shibori-leaf-blind.jpg',
    price: 3090,
    compareAtPrice: 3590,
    badge: 'Atelier Pick',
  },
];

interface FallbackArtwork {
  title: string;
  slug: string;
  category: string;
  description: string;
  image: string;
  imageFit?: 'contain' | 'cover';
  price: number;
  compareAtPrice: number;
  badge: string;
}

const FALLBACK_BESTSELLER_ARTWORKS: FallbackArtwork[] = [
  {
    title: 'Terracotta Horizon Impasto Canvas',
    slug: 'terracotta-horizon-impasto-canvas',
    category: 'Abstract Canvas',
    description: 'Hand-textured terracotta and warm ivory impasto on gallery-wrapped canvas.',
    image: '/images/impasto-terracotta-oak.jpg',
    price: 5490,
    compareAtPrice: 6490,
    badge: 'Bestseller',
  },
  {
    title: 'Coastal Horizon Tranquility Canvas',
    slug: 'coastal-horizon-tranquility-canvas',
    category: 'Canvas Art',
    description: 'Serene coastal sea mist and impasto surf over Belgian linen canvas.',
    image: '/images/canvas-art/coastal-horizon-canvas.jpg',
    price: 4950,
    compareAtPrice: 5890,
    badge: 'Bestseller',
  },
  {
    title: 'Travertine Arches Impasto Canvas',
    slug: 'travertine-arches-impasto-canvas',
    category: 'Abstract Canvas',
    description: 'Warm sand arches and mineral texture on unframed gallery-wrapped canvas.',
    image: '/images/canvas-art/travertine-arches-canvas.jpg',
    price: 5690,
    compareAtPrice: 6690,
    badge: 'Bestseller',
  },
  {
    title: 'Emerald Mist Valleys Canvas',
    slug: 'emerald-mist-valleys-canvas',
    category: 'Nature Art',
    description: 'Deep botanical green mist and mountain brushwork on cotton-linen canvas.',
    image: '/images/canvas-art/emerald-mist-valleys-canvas.jpg',
    price: 5190,
    compareAtPrice: 6190,
    badge: 'Bestseller',
  },
];

const FALLBACK_NEW_ARRIVAL_ARTWORKS: FallbackArtwork[] = [
  {
    title: 'Wildflower Meadow Impasto Canvas',
    slug: 'wildflower-meadow-impasto-canvas',
    category: 'Nature Art',
    description: 'Layered golden meadow daisies and sage stems in tactile impasto on stretched canvas.',
    image: '/images/canvas-art/wildflower-meadow-canvas.jpg',
    price: 5290,
    compareAtPrice: 6200,
    badge: 'New Canvas',
  },
  {
    title: 'Sienna Palm & Sunburst Roller Blind',
    slug: 'sienna-palm-sunburst-roller-blind',
    category: 'Roller Blinds',
    description: 'Stylized botanical palm silhouettes over muted terracotta solar medallions.',
    image: '/images/roller-blinds/botanical-palm-terracotta-blind.jpg',
    price: 3190,
    compareAtPrice: 3690,
    badge: 'New Blind',
  },
  {
    title: 'Geometric Terracotta & Sage Canvas',
    slug: 'geometric-terracotta-sage-canvas',
    category: 'Modern Art',
    description: 'Architectural geometric curves in clay terracotta and deep pine on deep-edge canvas.',
    image: '/images/canvas-art/bauhaus-gallery-canvas.jpg',
    price: 4890,
    compareAtPrice: 5800,
    badge: 'New Canvas',
  },
  {
    title: 'Terracotta Bauhaus Archway Roller Blind',
    slug: 'terracotta-bauhaus-archway-roller-blind',
    category: 'Roller Blinds',
    description: 'Warm terracotta and pine modernist arch print on thermal blackout canvas cloth.',
    image: '/images/roller-blinds/terracotta-arch-bauhaus-blind.jpg',
    price: 3390,
    compareAtPrice: 3890,
    badge: 'Signature',
  },
  {
    title: 'Silver Eucalyptus Brushwork Canvas',
    slug: 'silver-eucalyptus-brushwork-canvas',
    category: 'Nature Art',
    description: 'Airy silver-dollar eucalyptus leaves painted on raw gallery-wrapped Belgian linen.',
    image: '/images/canvas-art/eucalyptus-detail-canvas.jpg',
    price: 4490,
    compareAtPrice: 5200,
    badge: 'New Canvas',
  },
  {
    title: 'Kyoto Sage Ginkgo Fan Roller Blind',
    slug: 'kyoto-sage-ginkgo-fan-roller-blind',
    category: 'Roller Blinds',
    description: 'Soft sage Japanese ginkgo leaf print on light-filtering linen canvas.',
    image: '/images/roller-blinds/sage-ginkgo-fan-blind.jpg',
    price: 3190,
    compareAtPrice: 3690,
    badge: 'New Blind',
  },
  {
    title: 'Raw Linen & Sienna Earth Gallery Canvas',
    slug: 'raw-linen-sienna-earth-canvas',
    category: 'Canvas Art',
    description: 'Minimal raw-linen texture and warm sienna relief on unframed canvas.',
    image: '/images/canvas-earth-horizon.jpg',
    price: 6490,
    compareAtPrice: 7490,
    badge: 'New Canvas',
  },
  {
    title: 'Alpine Sunset Five-Panel Canvas Set',
    slug: 'alpine-sunset-five-panel-canvas',
    category: 'Canvas Art',
    description: 'A golden sunset over alpine peaks and a still lake, in five coordinated canvas panels.',
    image: '/images/canvas-art/alpine-sunset-five-panel.jpeg',
    price: 12990,
    compareAtPrice: 14990,
    badge: 'New arrival',
    imageFit: 'contain',
  },
  {
    title: 'Together at Golden Hour Canvas Duo',
    slug: 'together-golden-hour-canvas-duo',
    category: 'Canvas Art',
    description: 'A warm, romantic pair of photographs for a personal gallery wall.',
    image: '/images/canvas-art/golden-hour-canvas-duo.jpeg',
    price: 8490,
    compareAtPrice: 9990,
    badge: 'New arrival',
    imageFit: 'contain',
  },
  {
    title: 'Soft Petal Abstract Canvas',
    slug: 'soft-petal-abstract-canvas',
    category: 'Canvas Art',
    description: 'A gentle floral abstract in soft ivory, pale gold, and warm ochre.',
    image: '/images/canvas-art/soft-petal-abstract-canvas.jpeg',
    price: 6490,
    compareAtPrice: 7490,
    badge: 'New arrival',
    imageFit: 'contain',
  },
  {
    title: 'Family Moments Gallery Canvas Set',
    slug: 'family-moments-gallery-canvas-set',
    category: 'Canvas Art',
    description: 'A coordinated family portrait gallery set printed as frameless canvas panels.',
    image: '/images/canvas-art/family-moments-gallery-canvas.jpeg',
    price: 10990,
    compareAtPrice: 12990,
    badge: 'New arrival',
    imageFit: 'contain',
  },
];

function FallbackArtworkCard({ artwork }: { artwork: FallbackArtwork }) {
  return (
    <Link
      href={`/product/${artwork.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-[3px] border border-[#DFD6C5] bg-white shadow-card transition-all duration-300 hover:border-brown/30 hover:shadow-elevated"
    >
      <div className="p-2.5 pb-0 sm:p-3 sm:pb-0">
        <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[2px] bg-[#F4EEE2] ring-1 ring-inset ring-[#E3D9C7]">
          <Image
            src={artwork.image}
            alt={`${artwork.title} — ${artwork.category} by Story Art Studio`}
            fill
            sizes="(max-width: 479px) 100vw, (max-width: 1023px) 50vw, 25vw"
            className={`${artwork.imageFit === 'contain' ? 'object-contain p-3.5' : 'object-cover'} object-center transition-transform duration-700 ease-out group-hover:scale-[1.035]`}
          />
          <span className="absolute left-2 top-2 rounded-[2px] border border-[#D8CEBC] bg-[#FAF6EE]/95 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-brown shadow-xs sm:left-2.5 sm:top-2.5">
            {artwork.badge}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col px-3 pb-3 pt-2.5 sm:px-3.5 sm:pb-3.5 sm:pt-3">
        <div className="flex min-h-[1rem] items-center justify-between gap-2 text-[10px] font-medium uppercase tracking-[0.13em] text-brown-muted sm:text-[10.5px]">
          <span className="truncate">{artwork.category}</span>
          <span className="shrink-0">Gallery Wrap</span>
        </div>
        <h3 className="mt-1.5 line-clamp-2 min-h-[2.6rem] font-serif text-[18px] font-medium leading-[1.24] text-brown transition-colors group-hover:text-terracotta sm:min-h-[3.0rem] sm:text-[20px]">
          {artwork.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-brown-muted sm:text-sm">
          {artwork.description}
        </p>
        <div className="mt-auto flex items-baseline gap-2 border-t border-border/55 pt-2.5 sm:pt-3">
          <span className="text-sm font-semibold tabular-nums text-brown sm:text-[15px]">
            {formatINR(artwork.price)}
          </span>
          <span className="text-[11px] text-brown-soft line-through tabular-nums sm:text-xs">
            {formatINR(artwork.compareAtPrice)}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function HomepageClient({ initialData }: { initialData: HomepagePayload }) {
  const [data, setData] = useState<HomepagePayload>(initialData);
  const [syncingExhibition, setSyncingExhibition] = useState(
    initialData.categories.length === 0 && initialData.bestsellers.length === 0
  );
  const [freshFilter, setFreshFilter] = useState<'all' | 'canvas' | 'blinds'>('all');

  const orderedFreshNewArrivals = useMemo(() => {
    const portraitOrSquareCanvases = data.newArrivals.filter(
      (p) => !isRollerBlindProduct(p) && p.orientation !== 'landscape'
    );
    const landscapeCanvases = data.newArrivals.filter(
      (p) => !isRollerBlindProduct(p) && p.orientation === 'landscape'
    );
    const canvases = [...portraitOrSquareCanvases, ...landscapeCanvases];
    const blinds = data.newArrivals.filter((p) => isRollerBlindProduct(p));
    const merged: Product[] = [];
    const maxLen = Math.max(canvases.length, blinds.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (i < canvases.length) merged.push(canvases[i]);
      if (i < blinds.length) merged.push(blinds[i]);
    }
    return merged;
  }, [data.newArrivals]);

  const freshCanvasReleases = useMemo(
    () => orderedFreshNewArrivals.filter((p) => !isRollerBlindProduct(p)),
    [orderedFreshNewArrivals]
  );
  const freshBlindReleases = useMemo(
    () =>
      orderedFreshNewArrivals.some((p) => isRollerBlindProduct(p))
        ? orderedFreshNewArrivals.filter((p) => isRollerBlindProduct(p))
        : data.rollerBlinds || [],
    [orderedFreshNewArrivals, data.rollerBlinds]
  );
  const visibleFreshProducts = useMemo(() => {
    if (freshFilter === 'canvas') return freshCanvasReleases.slice(0, 8);
    if (freshFilter === 'blinds') return freshBlindReleases.slice(0, 8);
    return orderedFreshNewArrivals.slice(0, 8);
  }, [orderedFreshNewArrivals, freshBlindReleases, freshCanvasReleases, freshFilter]);

  const rootRef = useRef<HTMLDivElement>(null);
  const heroParallaxRef = useRef<HTMLDivElement>(null);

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
          setSyncingExhibition(false);
        }
      } catch {
        if (active && attempt < RETRY_DELAYS_MS.length) {
          timerId = setTimeout(() => void loadHomepage(attempt + 1), RETRY_DELAYS_MS[attempt]);
        } else if (active) {
          setSyncingExhibition(false);
        }
      }
    };

    void loadHomepage();
    return () => {
      active = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [initialData.categories.length, initialData.newArrivals.length]);

  // Lightweight GPU section reveal without JS scroll-scrub loops
  useEffect(() => {
    if (typeof window === 'undefined' || !rootRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const nodes = Array.from(rootRef.current.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (nodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement;
            target.animate(
              [{ transform: 'translateY(14px)' }, { transform: 'translateY(0px)' }],
              { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' }
            );
            observer.unobserve(target);
          }
        }
      },
      { rootMargin: '0px 0px -5% 0px', threshold: 0.05 }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [data.sections.length]);

  const sectionsOrdered = useMemo(() => {
    const incoming = data.sections || [];
    const merged: Array<HomepageSection & { _fallbackIdx: number }> = DEFAULT_FALLBACK_SECTIONS.map(
      (fallback, idx) => {
        const configured = incoming.find(
          (item) =>
            (item.sectionKey && item.sectionKey === fallback.sectionKey) ||
            item.sectionType === fallback.sectionType
        );
        return {
          ...fallback,
          ...(configured || {}),
          title: configured?.title || fallback.title,
          subtitle: configured?.subtitle ?? fallback.subtitle,
          displayOrder:
            configured && typeof configured.displayOrder === 'number'
              ? configured.displayOrder
              : idx + 2,
          isVisible: configured ? configured.isVisible !== false : fallback.isVisible !== false,
          content: {
            ...(fallback.content || {}),
            ...(configured?.content || {}),
          },
          _fallbackIdx: idx,
        };
      }
    );

    const announcementCfg = incoming.find(
      (item) => item.sectionType === 'announcement' && item.isVisible === true
    );
    if (announcementCfg) {
      merged.unshift({
        ...announcementCfg,
        displayOrder:
          typeof announcementCfg.displayOrder === 'number' ? announcementCfg.displayOrder : 1,
        _fallbackIdx: -1,
      });
    }

    return merged
      .filter((section) => section.isVisible !== false)
      .sort((a, b) => a.displayOrder - b.displayOrder || a._fallbackIdx - b._fallbackIdx);
  }, [data.sections]);

  const renderSection = (section: HomepageSection) => {
    switch (section.sectionType) {
      case 'announcement':
        return (
          <div
            key={section.sectionKey || 'announcement'}
            className="border-b border-border bg-brown px-4 py-2 text-center text-[11px] font-medium text-ivory sm:text-xs"
          >
            <div className="gallery-container flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <span>{section.title}</span>
              {Boolean(section.content?.ctaText) && (
                <Link
                  href={String(section.content?.ctaLink || '/shop')}
                  className="font-semibold text-terracotta underline underline-offset-4 hover:text-white"
                >
                  {String(section.content.ctaText)}
                </Link>
              )}
            </div>
          </div>
        );

      case 'hero':
        return (
          <AnimatedHeroExhibition
            key={section.sectionKey}
            section={section}
            heroParallaxRef={heroParallaxRef}
          />
        );

      case 'featured_collections': {
        const items = section.content?.items?.length
          ? section.content.items
          : FALLBACK_COLLECTION_ITEMS;
        const galleryHighlights = [
          'Unframed canvas prints',
          'Multiple sizes to choose from',
          'Colour for every kind of room',
        ];
        return (
          <section
            id="featured-collections"
            key={section.sectionKey}
            data-reveal
            className="pt-8 pb-14 sm:py-20"
          >
            <div
              aria-label="Gallery highlights"
              className="mb-8 border-y border-border bg-champagne/45 sm:mb-12"
            >
              {/* Mobile: continuous GPU-composited marquee ticker strip */}
              <div className="storyart-marquee-mask w-full overflow-hidden py-3 sm:hidden">
                <div className="storyart-marquee-track">
                  <div className="flex shrink-0 items-center gap-4 pr-4">
                    {galleryHighlights.map((highlight) => (
                      <React.Fragment key={highlight}>
                        <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.16em] text-brown">
                          {highlight}
                        </span>
                        <span
                          aria-hidden="true"
                          className="h-1 w-1 shrink-0 rounded-full bg-terracotta/70"
                        />
                      </React.Fragment>
                    ))}
                  </div>
                  <div
                    aria-hidden="true"
                    className="storyart-marquee-duplicate flex shrink-0 items-center gap-4 pr-4"
                  >
                    {galleryHighlights.map((highlight) => (
                      <React.Fragment key={`dup-${highlight}`}>
                        <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.16em] text-brown">
                          {highlight}
                        </span>
                        <span className="h-1 w-1 shrink-0 rounded-full bg-terracotta/70" />
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tablet & Desktop: crisp 3-column architectural bar */}
              <div className="gallery-container hidden grid-cols-3 gap-3 py-5 text-center text-xs font-semibold uppercase tracking-[0.16em] text-brown-muted sm:grid">
                {galleryHighlights.map((highlight) => (
                  <span key={highlight}>{highlight}</span>
                ))}
              </div>
            </div>
            <div className="gallery-container">
              <SectionHeading
                eyebrow="Curated Series"
                title={section.title}
                subtitle={section.subtitle}
                align="left"
                action={
                  <Link href="/collections">
                    <Button variant="outline" size="sm">
                      All Collections <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                }
              />

              <div className="grid gap-6 md:grid-cols-2 md:grid-rows-2">
                {items.map((col, idx) => (
                  <Link
                    key={idx}
                    href={col.href}
                    className={`group relative overflow-hidden rounded-[2px] border border-border bg-[#FBF9F4] shadow-card ${
                      idx === 0 ? 'md:row-span-2 md:flex md:flex-col' : ''
                    }`}
                  >
                    <div
                      className={`overflow-hidden border-b border-border bg-champagne/40 ${
                        idx === 0 ? 'aspect-[4/3] md:min-h-0 md:flex-1' : 'aspect-[4/3]'
                      }`}
                    >
                      <SafeImage
                        src={resolveImageUrl(col.image, col.title)}
                        fallbackSeed={col.title}
                        alt={`${col.title} canvas collection at Story Art Studio`}
                        width={960}
                        height={720}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-6">
                      <h3 className="font-serif text-2xl font-normal text-brown group-hover:text-terracotta">
                        {col.title}
                      </h3>
                      <p className="mt-2 text-sm text-brown-muted">{col.description}</p>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brown underline underline-offset-4">
                        Explore {col.title} <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        );
      }

      case 'categories':
        {
        const categories = data.categories.length ? data.categories : FALLBACK_CATEGORIES;
        return (
          <section
            key={section.sectionKey}
            data-reveal
            className="border-y border-border bg-champagne/55 py-16 sm:py-20"
          >
            <div className="gallery-container">
              <SectionHeading
                eyebrow="Browse Mediums"
                title={section.title}
                subtitle={section.subtitle}
              />
              <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 no-scrollbar sm:gap-5 lg:grid lg:grid-cols-6 lg:overflow-visible">
                {categories.slice(0, 12).map((cat) => (
                  <Link
                    key={cat._id}
                    href={`/shop?category=${cat.slug}`}
                    className="group w-[min(78vw,18rem)] min-w-0 snap-start shrink-0 overflow-hidden rounded-[2px] border border-border bg-[#FBF9F4] shadow-card transition-transform hover:-translate-y-1 sm:w-[172px] lg:w-auto"
                  >
                    <div className="aspect-square w-full overflow-hidden bg-ivory">
                      <SafeImage
                        src={getCanvasCategoryImageUrl(cat.slug, cat.image)}
                        fallbackSeed={cat.slug || cat.name}
                        alt={`${getCanvasCategoryLabel(cat.slug, cat.name)} collection by Story Art Studio`}
                        width={540}
                        height={540}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-3 text-center">
                      <h3 className="font-serif text-base font-medium text-brown">
                        {getCanvasCategoryLabel(cat.slug, cat.name)}
                      </h3>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        );
        }

      case 'bestsellers':
        return (
          <section id="bestsellers" key={section.sectionKey} data-reveal className="scroll-mt-20 py-16 sm:py-20">
            <div className="gallery-container">
              <SectionHeading
                eyebrow="Collector Favorites"
                title={section.title}
                subtitle={section.subtitle}
                align="left"
                action={
                  <Link href="/shop?sort=bestselling">
                    <Button variant="outline" size="sm">
                      View All Bestsellers
                    </Button>
                  </Link>
                }
              />
              {data.bestsellers.length > 0 ? (
                <div className="flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto pb-2 no-scrollbar sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible lg:grid-cols-4 lg:gap-6">
                  {data.bestsellers.slice(0, 4).map((product) => (
                    <div
                      key={product._id}
                      className="h-full w-full shrink-0 snap-start sm:w-auto"
                    >
                      <ProductCard product={product} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 sm:gap-6 lg:grid-cols-4">
                  {FALLBACK_BESTSELLER_ARTWORKS.map((artwork) => (
                    <FallbackArtworkCard key={artwork.slug} artwork={artwork} />
                  ))}
                </div>
              )}
            </div>
          </section>
        );

      case 'new_arrivals':
        return (
          <React.Fragment key={section.sectionKey}>
            <section
              id="fresh-on-canvas"
              data-reveal
              className="scroll-mt-20 border-t border-border bg-white/70 py-16 sm:py-20"
            >
              <div className="gallery-container">
                <SectionHeading
                  eyebrow="Fresh From Studio"
                  title={section.title}
                  subtitle={section.subtitle}
                  align="left"
                  action={
                    <Link href="/shop?sort=newest">
                      <Button variant="outline" size="sm">
                        Shop New Arrivals
                      </Button>
                    </Link>
                  }
                />

                {/* Studio Medium Filter Strip */}
                {data.newArrivals.length > 0 && (
                  <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
                    <div
                      role="tablist"
                      aria-label="Filter fresh studio releases"
                      className="flex flex-wrap items-center gap-2"
                    >
                      {[
                        {
                          key: 'all' as const,
                          label: 'All Releases',
                          count: Math.min(data.newArrivals.length, 8),
                        },
                        {
                          key: 'canvas' as const,
                          label: 'Canvas Artworks',
                          count: Math.min(freshCanvasReleases.length, 8),
                        },
                        {
                          key: 'blinds' as const,
                          label: 'Roller Blinds',
                          count: Math.min(freshBlindReleases.length, 8),
                        },
                      ].map((tab) => {
                        const active = freshFilter === tab.key;
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setFreshFilter(tab.key)}
                            className={cn(
                              'inline-flex h-9 items-center gap-1.5 rounded-[3px] border px-3.5 text-xs font-medium transition-colors',
                              active
                                ? 'border-brown bg-brown text-ivory'
                                : 'border-border bg-ivory/80 text-brown hover:border-brown/50 hover:bg-champagne/60'
                            )}
                          >
                            <span>{tab.label}</span>
                            <span
                              className={cn(
                                'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                                active ? 'bg-white/20 text-ivory' : 'bg-champagne text-brown'
                              )}
                            >
                              {tab.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-xs text-brown-muted">
                      Unframed 380 GSM cotton-linen canvases &amp; tailored window blinds
                    </p>
                  </div>
                )}

                {visibleFreshProducts.length > 0 ? (
                  <div className="flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto pb-2 no-scrollbar sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible lg:grid-cols-4 lg:gap-6">
                    {visibleFreshProducts.map((product) => (
                      <div
                        key={product._id}
                        className="h-full w-[78vw] max-w-[300px] shrink-0 snap-start sm:w-auto sm:max-w-none"
                      >
                        <ProductCard product={product} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 sm:gap-6 lg:grid-cols-4">
                    {FALLBACK_NEW_ARRIVAL_ARTWORKS.map((artwork) => (
                      <FallbackArtworkCard key={artwork.slug} artwork={artwork} />
                    ))}
                  </div>
                )}

                {/* Wide-Format Canvas Room Pairing Highlights */}
                {freshFilter !== 'blinds' && (
                  <div className="mt-10 grid gap-5 lg:grid-cols-2">
                    <Link
                      href="/product/tuscan-sunlit-cypress-triptych-canvas"
                      className="group relative flex flex-col overflow-hidden rounded-[2px] border border-border bg-[#FBF9F4] shadow-card transition-shadow hover:shadow-elevated sm:flex-row"
                    >
                      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-ivory sm:aspect-auto sm:w-[54%]">
                        <SafeImage
                          src="/images/canvas-art/tuscan-triptych-canvas.jpg"
                          fallbackSrc="/images/canvas-earth-horizon.jpg"
                          alt="Tuscan Sunlit Cypress Three-Panel Canvas Set by Story Art Studio"
                          width={960}
                          height={600}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                        <span className="absolute left-3 top-3 rounded-[2px] bg-ivory/95 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-brown">
                          3-Panel Canvas Set
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
                            Panoramic Linen Canvas
                          </p>
                          <h3 className="mt-1.5 font-serif text-lg font-medium text-brown group-hover:text-terracotta">
                            Tuscan Sunlit Cypress Triptych Canvas
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-brown-muted">
                            Three stretched unframed canvas panels capturing golden hillside brushwork.
                          </p>
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
                          <span className="text-sm font-semibold tabular-nums text-brown">
                            From {formatINR(9490)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-brown transition-transform group-hover:translate-x-0.5">
                            Explore Set <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </div>
                    </Link>

                    <Link
                      href="/product/coastal-horizon-tranquility-canvas"
                      className="group relative flex flex-col overflow-hidden rounded-[2px] border border-border bg-[#FBF9F4] shadow-card transition-shadow hover:shadow-elevated sm:flex-row"
                    >
                      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-ivory sm:aspect-auto sm:w-[54%]">
                        <SafeImage
                          src="/images/canvas-art/seascape-bench-canvas.jpg"
                          fallbackSrc="/images/canvas-earth-horizon.jpg"
                          alt="Coastal Horizon Panoramic Statement Canvas in Sunlit Room by Story Art Studio"
                          width={960}
                          height={600}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                        <span className="absolute left-3 top-3 rounded-[2px] bg-ivory/95 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-brown">
                          Gallery Wrap Canvas
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
                            Studio Bestseller
                          </p>
                          <h3 className="mt-1.5 font-serif text-lg font-medium text-brown group-hover:text-terracotta">
                            Coastal Horizon Tranquility Canvas
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-brown-muted">
                            Serene coastal sea mist and impasto surf over Belgian linen canvas.
                          </p>
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
                          <span className="text-sm font-semibold tabular-nums text-brown">
                            From {formatINR(4950)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-brown transition-transform group-hover:translate-x-0.5">
                            View Canvas <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  </div>
                )}
              </div>
            </section>

            {/* Printed Architectural Window Collection: Designer Roller Blinds */}
            <section
              id="roller-blinds"
              data-reveal
              className="scroll-mt-20 border-t border-border bg-ivory py-16 sm:py-20"
            >
              <div className="gallery-container">
                <SectionHeading
                  eyebrow="Window Architecture"
                  title="Designer Printed Roller Blinds"
                  subtitle="Blackout and light-filtering window blinds printed in original botanical and geometric designs."
                  align="left"
                  action={
                    <Link href="/shop?category=roller-blinds">
                      <Button variant="outline" size="sm">
                        Shop Roller Blinds <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  }
                />
                {data.rollerBlinds && data.rollerBlinds.length > 0 ? (
                  <div className="flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto pb-2 no-scrollbar sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible lg:grid-cols-4 lg:gap-6">
                    {data.rollerBlinds.slice(0, 4).map((blind) => (
                      <div
                        key={blind._id}
                        className="h-full w-[78vw] max-w-[300px] shrink-0 snap-start sm:w-auto sm:max-w-none"
                      >
                        <ProductCard product={blind} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 sm:gap-6 lg:grid-cols-4">
                    {FALLBACK_ROLLER_BLINDS.map((blind) => (
                      <FallbackArtworkCard key={blind.slug} artwork={blind} />
                    ))}
                  </div>
                )}
              </div>
            </section>
          </React.Fragment>
        );

      case 'wall_art':
        return <WallArtSection key={section.sectionKey} section={section} />;

      case 'custom_frame_promo':
        return <CustomFramePromoSection key={section.sectionKey} section={section} />;

      case 'auction_highlight':
        return (
          <AuctionHighlightSection
            key={section.sectionKey}
            section={section}
            featuredAuction={data.liveAuctions?.[0]}
          />
        );

      case 'why_choose_us':
        return <WhyChooseUsSection key={section.sectionKey} section={section} />;

      case 'testimonials':
        return <TestimonialsSection key={section.sectionKey} section={section} />;

      case 'social_gallery':
        return <SocialGallerySection key={section.sectionKey} section={section} />;

      case 'newsletter':
        // Single Collector Journal & Inquiry box lives cleanly in Landing Footer
        return null;

      default:
        return null;
    }
  };

  return (
    <div ref={rootRef}>
      <ScrollProgressHairline />
      {syncingExhibition && (
        <div className="border-b border-border bg-champagne/50 py-2 text-center text-xs text-brown">
          Waking gallery catalog server — curated works will appear momentarily...
        </div>
      )}
      {sectionsOrdered.map(renderSection)}

      {/* Story Art Studio Brand Authority & Collector FAQ Section for Organic Search */}
      <section
        aria-labelledby="story-art-studio-guide"
        data-reveal
        className="border-t border-border bg-white py-14 sm:py-20"
      >
        <div className="gallery-container grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-terracotta">
              About Story Art Studio
            </p>
            <h2
              id="story-art-studio-guide"
              className="mt-2 font-serif text-3xl font-medium leading-tight text-brown sm:text-4xl"
            >
              Story Art Studio — Canvas Art &amp; Printed Roller Blinds in India
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-brown-muted sm:text-[15px]">
              <strong>Story Art Studio</strong> (also known as <strong>STORY ART</strong>) designs and
              curates gallery-wrapped unframed canvas wall art, bespoke framing, and original printed
              window roller blinds from our Kala Ghoda atelier in Mumbai. Every canvas print is
              crafted with archival pigment inks on heavy cotton-linen canvas and delivered safely
              across India.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-[2px] border border-brown bg-brown px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-ivory transition-colors hover:bg-brown-deep"
              >
                Explore Story Art Catalog <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/about"
                className="inline-flex items-center gap-2 rounded-[2px] border border-border px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-brown transition-colors hover:border-brown"
              >
                Visit Story Art Studio
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {STUDIO_FAQS.map((faq) => (
              <article
                key={faq.question}
                className="rounded-[3px] border border-border bg-ivory/60 p-5"
              >
                <h3 className="font-serif text-lg font-medium text-brown">{faq.question}</h3>
                <p className="mt-2 text-xs leading-relaxed text-brown-muted sm:text-sm">
                  {faq.answer}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
