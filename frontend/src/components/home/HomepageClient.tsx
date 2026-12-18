'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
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
  formatINR,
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
    title: 'Designer printed roller blinds',
    description: 'Botanical and architectural motifs printed on blackout & linen canvas blinds.',
    href: '/shop?category=roller-blinds',
    image: '/images/roller-blinds/emerald-leaf-trellis-blind.jpg',
  },
  {
    title: 'Linen, sienna & quiet neutrals',
    description: 'Natural colour and tactile canvas artwork for calmer corners.',
    href: '/shop?category=canvas-art',
    image: '/images/canvas-art/abstract-earth.svg',
  },
];

const FALLBACK_CATEGORIES: Category[] = [
  ['canvas-art', 'Canvas Art', '/images/canvas-art/abstract-earth.svg'],
  ['roller-blinds', 'Roller Blinds', '/images/roller-blinds/emerald-leaf-trellis-blind.jpg'],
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
    image: '/images/canvas-art/terracotta-horizon.svg',
    price: 5490,
    compareAtPrice: 6490,
    badge: 'Bestseller',
  },
];

const FALLBACK_NEW_ARRIVAL_ARTWORKS: FallbackArtwork[] = [
  {
    title: 'Raw Linen & Sienna Earth Gallery Canvas',
    slug: 'raw-linen-sienna-earth-canvas',
    category: 'Canvas Art',
    description: 'Minimal raw-linen texture and warm sienna relief on unframed canvas.',
    image: '/images/canvas-art/abstract-earth.svg',
    price: 6490,
    compareAtPrice: 7490,
    badge: 'New arrival',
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
      className="group flex h-full flex-col overflow-hidden rounded-[2px] border border-border bg-[#FBF9F4] shadow-card transition-shadow hover:shadow-elevated"
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-ivory">
        <Image
          src={artwork.image}
          alt={artwork.title}
          fill
          sizes="(max-width: 479px) 100vw, (max-width: 1023px) 50vw, 25vw"
          className={`${artwork.imageFit === 'contain' ? 'object-contain' : 'object-cover'} transition-transform duration-700 ease-out group-hover:scale-105`}
        />
        <span className="absolute left-2 top-2 rounded-[2px] bg-ivory/95 px-2 py-1 text-[9px] font-medium uppercase tracking-wider text-brown sm:left-3 sm:top-3">
          {artwork.badge}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-brown-muted sm:text-[11px]">
          <span className="truncate">{artwork.category}</span>
          <span className="shrink-0">Gallery Wrap</span>
        </div>
        <h3 className="mt-1.5 line-clamp-2 font-serif text-base font-medium leading-snug text-brown group-hover:text-terracotta sm:text-lg">
          {artwork.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-brown-muted sm:text-sm">
          {artwork.description}
        </p>
        <div className="mt-auto flex items-baseline gap-2 pt-3">
          <span className="text-sm font-semibold tabular-nums text-brown sm:text-base">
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
                    className="group w-[min(78vw,18rem)] min-w-0 snap-start shrink-0 overflow-hidden rounded-[2px] border border-border bg-[#FBF9F4] shadow-card transition-transform hover:-translate-y-1 sm:w-[172px] lg:w-auto"
                  >
                    <div className="aspect-square w-full overflow-hidden bg-ivory">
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
                <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 no-scrollbar sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible lg:grid-cols-4">
                  {data.bestsellers.slice(0, 4).map((product) => (
                    <div
                      key={product._id}
                      className="w-[min(84vw,324px)] shrink-0 snap-start sm:w-auto"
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
                  <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 no-scrollbar sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible lg:grid-cols-4">
                    {data.newArrivals.slice(0, 4).map((product) => (
                      <div
                        key={product._id}
                        className="w-[min(84vw,324px)] shrink-0 snap-start sm:w-auto"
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
              </div>
            </section>

            {/* Printed Architectural Window Collection: Designer Roller Blinds */}
            <section
              id="roller-blinds"
              data-reveal
              className="border-t border-border bg-ivory py-16 sm:py-20"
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
                  <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 no-scrollbar sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible lg:grid-cols-4">
                    {data.rollerBlinds.slice(0, 4).map((blind) => (
                      <div
                        key={blind._id}
                        className="w-[min(84vw,324px)] shrink-0 snap-start sm:w-auto"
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
