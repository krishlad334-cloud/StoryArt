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
import { resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { Auction, Category, HomepageSection, Product } from '@/types';

gsap.registerPlugin(ScrollTrigger);

export interface HomepagePayload {
  sections: HomepageSection[];
  categories: Category[];
  featured: Product[];
  bestsellers: Product[];
  newArrivals: Product[];
  limitedEdition: Product[];
  liveAuctions: Auction[];
}

const DEFAULT_FALLBACK_SECTIONS = [
  { sectionKey: 'hero', sectionType: 'hero', title: 'Every Frame Tells a Story', content: {} },
  { sectionKey: 'featured_collections', sectionType: 'featured_collections', title: 'Curated Editorial Collections', content: {} },
  { sectionKey: 'categories', sectionType: 'categories', title: 'Shop by Category', content: {} },
  { sectionKey: 'bestsellers', sectionType: 'bestsellers', title: 'Best-Selling Frames', content: {} },
  { sectionKey: 'new_arrivals', sectionType: 'new_arrivals', title: 'New Arrivals', content: {} },
  { sectionKey: 'wall_art', sectionType: 'wall_art', title: 'The Wall Art Sanctuary', content: {} },
  { sectionKey: 'custom_frame_promo', sectionType: 'custom_frame_promo', title: 'Bespoke Custom Frame Builder', content: {} },
  { sectionKey: 'auction_highlight', sectionType: 'auction_highlight', title: 'Seven Days Live Auction', content: {} },
  { sectionKey: 'limited_edition', sectionType: 'limited_edition', title: 'Limited Edition & Collector Works', content: {} },
  { sectionKey: 'why_choose_us', sectionType: 'why_choose_us', title: 'Why Collectors Choose Story Art', content: {} },
  { sectionKey: 'testimonials', sectionType: 'testimonials', title: 'Collector Voices', content: {} },
  { sectionKey: 'social_gallery', sectionType: 'social_gallery', title: 'Inside Collector Spaces', content: {} },
  { sectionKey: 'newsletter', sectionType: 'newsletter', title: 'Join the Collector Journal', content: {} },
] as HomepageSection[];

const RETRY_DELAYS_MS = [2000, 3500, 5000, 7500];

const FALLBACK_COLLECTION_ITEMS = [
  {
    title: 'Wall Art Editions',
    description: 'Curated framed compositions for warm architectural interiors.',
    href: '/shop?category=wall-art',
    image: '/images/hero-gallery.jpg',
  },
  {
    title: 'Bespoke Custom Frame Studio',
    description: 'Upload your image and preview museum-grade framing finishes.',
    href: '/customize',
    image: '/images/custom-frame-studio.jpg',
  },
  {
    title: 'Live Auction & Digital Prints',
    description: 'Original collector works and instant archival print licenses.',
    href: '/auction',
    image: '/images/auction-mediterranean-dusk.jpg',
  },
];

const FALLBACK_LIMITED_EDITIONS = [
  {
    title: 'Sovereign Gold-Leaf Silkscreen',
    description: 'Signed and numbered collector edition with warm gold accents.',
    href: '/shop?limitedEdition=true',
    image: '/images/limited-silkscreen-gold.jpg',
  },
  {
    title: 'Atelier Diptych Gallery Wall Suite',
    description: 'A paired landscape composition curated for gallery-scale interiors.',
    href: '/shop?category=wall-art&limitedEdition=true',
    image: '/images/hero-gallery.jpg',
  },
  {
    title: 'Dusk Over Siena Original Oil',
    description: 'A one-of-one collector work from the Seven Days Live Auction.',
    href: '/auction',
    image: '/images/auction-mediterranean-dusk.jpg',
  },
];

const FALLBACK_CATEGORIES: Category[] = [
  ['wall-art', 'Wall Art', '/images/hero-gallery.jpg'],
  ['wooden-frames', 'Wooden Frames', '/images/vintage-colonnade-walnut.jpg'],
  ['metal-frames', 'Metal Frames', '/images/botanical-sage-brass.jpg'],
  ['canvas-art', 'Canvas Art', '/images/canvas-earth-horizon.jpg'],
  ['abstract-art', 'Abstract Art', '/images/impasto-terracotta-oak.jpg'],
  ['nature-art', 'Nature Art', '/images/nature-misty-meadow.jpg'],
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
    const visible = (data.sections || []).filter((s) => s.isVisible && s.sectionType !== 'announcement');
    if (visible.length > 0) {
      return [...visible].sort((a, b) => a.displayOrder - b.displayOrder);
    }
    return DEFAULT_FALLBACK_SECTIONS;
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
                        src={resolveImageUrl(cat.image)}
                        alt={cat.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-3 text-center">
                      <h3 className="font-serif text-base font-medium text-brown">{cat.name}</h3>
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

      case 'limited_edition':
        return (
          <section key={section.sectionKey} data-reveal className="py-16 sm:py-20">
            <div className="gallery-container">
              <SectionHeading
                eyebrow="Numbered Provenance"
                title={section.title}
                subtitle={section.subtitle}
                align="left"
                action={
                  <Link href="/shop?limitedEdition=true">
                    <Button variant="outline" size="sm">
                      Explore Editions
                    </Button>
                  </Link>
                }
              />
              {data.limitedEdition.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
                  {data.limitedEdition.slice(0, 3).map((product) => (
                    <ProductCard key={product._id} product={product} />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
                  {FALLBACK_LIMITED_EDITIONS.map((edition) => (
                    <Link
                      key={edition.title}
                      href={edition.href}
                      className="group overflow-hidden rounded-[2px] border border-border bg-[#FBF9F4] shadow-card"
                    >
                      <div className="aspect-[4/3] overflow-hidden border-b border-border bg-champagne/40">
                        <img
                          src={edition.image}
                          alt={edition.title}
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-5">
                        <h3 className="font-serif text-2xl font-normal text-brown group-hover:text-terracotta">
                          {edition.title}
                        </h3>
                        <p className="mt-2 text-sm text-brown-muted">{edition.description}</p>
                        <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brown underline underline-offset-4">
                          Explore Edition <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>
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
