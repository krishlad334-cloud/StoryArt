'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight } from 'lucide-react';
import {
  AnimatedHeroExhibition,
  ScrollProgressHairline,
} from '@/components/home/AnimatedHeroExhibition';
import {
  AuctionHighlightSection,
  CustomFramePromoSection,
  NewsletterSection,
  SocialGallerySection,
  TestimonialsSection,
  WallArtSection,
  WhyChooseUsSection,
} from '@/components/home/HomepageEditorialSections';
import { ProductCard } from '@/components/shop/ProductCard';
import { Button, SectionHeading } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import {
  getCanvasCategoryImageUrl,
  getCanvasCategoryLabel,
  resolveImageUrl,
} from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Auction, Category, HomepageSection, Product } from '@/types';

gsap.registerPlugin(ScrollTrigger);

export interface HomepagePayload {
  sections: Array<Pick<HomepageSection, 'sectionType' | 'isVisible'>>;
  categories: Category[];
  featured: Product[];
  bestsellers: Product[];
  newArrivals: Product[];
  limitedEdition: Product[];
  liveAuctions: Auction[];
}

const DEFAULT_FALLBACK_SECTIONS = [
  { sectionKey: 'hero', sectionType: 'hero', title: 'Canvas art for walls with a story', subtitle: 'Discover expressive, gallery-wrapped canvas prints made for the spaces you love.', content: {} },
  { sectionKey: 'featured_collections', sectionType: 'featured_collections', title: 'Find your kind of canvas', subtitle: 'Thoughtful art, beautiful texture, and colour that feels like home.', content: {} },
  { sectionKey: 'categories', sectionType: 'categories', title: 'Shop canvas by style', subtitle: 'Explore a canvas for every room and mood.', content: {} },
  { sectionKey: 'bestsellers', sectionType: 'bestsellers', title: 'Canvas favourites', subtitle: 'The artworks our community comes back to.', content: {} },
  { sectionKey: 'new_arrivals', sectionType: 'new_arrivals', title: 'Fresh on canvas', subtitle: 'New artwork for a new point of view.', content: {} },
  { sectionKey: 'wall_art', sectionType: 'wall_art', title: 'A little more life on your walls', subtitle: 'Art that brings texture, warmth, and a point of view to everyday spaces.', content: {} },
  { sectionKey: 'why_choose_us', sectionType: 'why_choose_us', title: 'Made for everyday living', subtitle: 'Thoughtful materials, rich colour, and a finish made to enjoy for years.', content: {} },
  { sectionKey: 'newsletter', sectionType: 'newsletter', title: 'A little art in your inbox', subtitle: 'New canvas releases, styling ideas, and studio notes.', content: {} },
] as HomepageSection[];

const RETRY_DELAYS_MS = [2000, 3500, 5000, 7500];

const FALLBACK_COLLECTION_ITEMS = [
  {
    title: 'Abstract in warm earth tones',
    description: 'Layered texture and soft terracotta for a room that feels grounded.',
    href: '/shop?category=abstract-art',
    image: '/images/canvas-art/terracotta-horizon.svg',
  },
  {
    title: 'Linen, sienna & quiet neutrals',
    description: 'Natural colour and tactile canvas for calmer corners.',
    href: '/shop?category=canvas-art',
    image: '/images/canvas-art/abstract-earth.svg',
  },
  {
    title: 'Canvas made for your space',
    description: 'Discover art-only canvas pieces in sizes that suit your walls.',
    href: '/shop',
    image: '/images/canvas-art/hero-room.svg',
  },
];

const FALLBACK_CATEGORIES: Category[] = [
  ['canvas-art', 'Canvas Art', '/images/canvas-art/abstract-earth.svg'],
  ['abstract-art', 'Abstract Canvas', '/images/canvas-art/terracotta-horizon.svg'],
  ['wall-art', 'Wall Canvas', '/images/canvas-art/hero-room.svg'],
].map(([slug, name, image], index) => ({
  _id: `fallback-category-${slug}`,
  slug,
  name,
  image,
  displayOrder: index + 1,
  isActive: true,
}));

function EmptyCatalogState({ label }: { label: string }) {
  return (
    <div className="rounded-[2px] border border-dashed border-border bg-white/45 px-6 py-10 text-center">
      <p className="font-serif text-xl text-brown">{label} are syncing</p>
      <p className="mt-2 text-sm text-brown-muted">Please refresh in a moment while the gallery catalog reconnects.</p>
    </div>
  );
}

export function HomepageClient({ initialData }: { initialData: HomepagePayload }) {
  const [data, setData] = useState<HomepagePayload>(initialData);
  const [syncingExhibition, setSyncingExhibition] = useState(
    initialData.categories.length === 0 && initialData.bestsellers.length === 0
  );
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const rootRef = useRef<HTMLDivElement>(null);
  const heroParallaxRef = useRef<HTMLDivElement>(null);

  // Hydrate latest dynamic homepage data from Express backend (with cold-start backoff)
  useEffect(() => {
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
  }, []);

  // GSAP ScrollTrigger reveals & hero parallax (respecting prefers-reduced-motion)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 28 },
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 92%',
              once: true,
            },
          }
        );
      });

      if (heroParallaxRef.current) {
        gsap.to(heroParallaxRef.current, {
          yPercent: 8,
          ease: 'none',
          scrollTrigger: {
            trigger: heroParallaxRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }
    }, rootRef);

    return () => ctx.revert();
  }, [data.sections.length]);

  const sectionsOrdered = useMemo(() => {
    return DEFAULT_FALLBACK_SECTIONS.filter((section) => {
      const configured = data.sections?.find((item) => item.sectionType === section.sectionType);
      return configured?.isVisible !== false;
    });
  }, [data.sections]);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterBusy(true);
    try {
      await apiFetch('/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail, source: 'homepage' }),
      });
      setNewsletterEmail('');
      pushToast({ title: 'Subscribed to the STORY ART Journal', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Subscription failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setNewsletterBusy(false);
    }
  };

  const renderSection = (section: HomepageSection) => {
    switch (section.sectionType) {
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
        return (
          <section id="featured-collections" key={section.sectionKey} data-reveal className="py-16 sm:py-20">
            <div className="mb-12 border-y border-border bg-champagne/45">
              <div className="gallery-container grid gap-3 py-4 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-brown-muted sm:grid-cols-3 sm:py-5 sm:text-xs">
                <span>Unframed canvas prints</span>
                <span>Multiple sizes to choose from</span>
                <span>Colour for every kind of room</span>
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
                      <img
                        src={resolveImageUrl(col.image)}
                        alt={col.title}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-6">
                      <h3 className="font-serif text-2xl font-normal text-brown group-hover:text-terracotta">
                        {col.title}
                      </h3>
                      <p className="mt-2 text-sm text-brown-muted">{col.description}</p>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brown underline underline-offset-4">
                        Explore Collection <ArrowRight className="h-3.5 w-3.5" />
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
                    className="group min-w-[152px] snap-start shrink-0 overflow-hidden rounded-[2px] border border-border bg-[#FBF9F4] shadow-card transition-transform hover:-translate-y-1 sm:min-w-[172px] lg:min-w-0"
                  >
                    <div className="aspect-square overflow-hidden bg-ivory">
                      <img
                        src={getCanvasCategoryImageUrl(cat.slug, cat.image)}
                        alt={getCanvasCategoryLabel(cat.slug, cat.name)}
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
          <section id="bestsellers" key={section.sectionKey} data-reveal className="py-16 sm:py-20">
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
                <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 sm:gap-6 lg:grid-cols-4">
                  {data.bestsellers.slice(0, 4).map((product) => (
                    <ProductCard key={product._id} product={product} />
                  ))}
                </div>
              ) : (
                <EmptyCatalogState label="Best-selling artworks" />
              )}
            </div>
          </section>
        );

      case 'new_arrivals':
        return (
          <section
            key={section.sectionKey}
            data-reveal
            className="border-t border-border bg-white/70 py-16 sm:py-20"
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
              {data.newArrivals.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 sm:gap-6 lg:grid-cols-4">
                  {data.newArrivals.slice(0, 4).map((product) => (
                    <ProductCard key={product._id} product={product} />
                  ))}
                </div>
              ) : (
                <EmptyCatalogState label="New artworks" />
              )}
            </div>
          </section>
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
        return (
          <NewsletterSection
            key={section.sectionKey}
            section={section}
            email={newsletterEmail}
            busy={newsletterBusy}
            onEmailChange={setNewsletterEmail}
            onSubmit={handleNewsletter}
          />
        );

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
    </div>
  );
}
