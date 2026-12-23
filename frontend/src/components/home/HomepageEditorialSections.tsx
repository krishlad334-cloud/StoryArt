'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Frame,
  Gavel,
  Heart,
  Instagram,
  Sparkles,
} from 'lucide-react';
import { Button, SectionHeading } from '@/components/ui/primitives';
import {
  formatINR,
  formatNumber,
  getAuctionArtworkImage,
  resolveImageUrl,
} from '@/lib/utils';
import { Auction, HomepageSection } from '@/types';

const FALLBACK_PILLARS = [
  { title: 'A canvas-first finish', description: 'Every artwork is presented as canvas, without an external picture frame.' },
  { title: 'Colour with character', description: 'Curated artwork brings expressive detail and warmth to your walls.' },
  { title: 'Made for your space', description: 'Choose a canvas size that feels right for your room and the art you love.' },
  { title: 'Packed with care', description: 'Your artwork is prepared thoughtfully for its journey home.' },
];

const FALLBACK_QUOTES = [
  { quote: 'The canvas brought just the right warmth and colour to our living space.', author: 'Story Art customer', location: 'Mumbai' },
  { quote: 'The artwork feels considered and looks lovely above our reading nook.', author: 'Story Art customer', location: 'Bengaluru' },
  { quote: 'A beautiful way to make a quiet corner feel like our own.', author: 'Story Art customer', location: 'Pune' },
];

const FALLBACK_SOCIAL_IMAGES = [
  { src: '/images/impasto-terracotta-oak.jpg', caption: 'Terracotta, texture, and warm light' },
  { src: '/images/canvas-earth-horizon.jpg', caption: 'Earth tones on gallery-wrapped canvas' },
  { src: '/images/canvas-art/eucalyptus-diptych-canvas.jpg', caption: 'A quiet botanical canvas study' },
  { src: '/images/canvas-art/wildflower-meadow-canvas.jpg', caption: 'Soft colour inspired by the outdoors' },
];

export function CountdownClock({ endTime }: { endTime: string }) {
  const [remaining, setRemaining] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, new Date(endTime).getTime() - Date.now());
      setRemaining({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        mins: Math.floor((diff / (1000 * 60)) % 60),
        secs: Math.floor((diff / 1000) % 60),
      });
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [endTime]);

  const blocks = [
    { label: 'Days', value: remaining.days },
    { label: 'Hrs', value: remaining.hours },
    { label: 'Min', value: remaining.mins },
    { label: 'Sec', value: remaining.secs },
  ];

  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-3">
      {blocks.map((b) => (
        <div
          key={b.label}
          className="rounded-[2px] border border-border bg-white px-2.5 py-2 text-center shadow-xs"
        >
          <div className="font-serif text-xl font-semibold tabular-nums text-brown sm:text-2xl">
            {String(b.value).padStart(2, '0')}
          </div>
          <div className="text-[10px] uppercase tracking-widest text-brown-muted">{b.label}</div>
        </div>
      ))}
    </div>
  );
}

export function AnimatedStat({
  target,
  suffix,
  label,
}: {
  target: number;
  suffix: string;
  label: string;
}) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          let start = 0;
          const step = Math.max(1, Math.ceil(target / 32));
          const timer = setInterval(() => {
            start += step;
            if (start >= target) {
              setVal(target);
              clearInterval(timer);
            } else {
              setVal(start);
            }
          }, 25);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [target]);

  return (
    <div ref={ref} className="text-left">
      <div className="font-serif text-3xl font-normal text-brown sm:text-4xl">
        {formatNumber(val)}
        <span className="text-terracotta">{suffix}</span>
      </div>
      <div className="mt-1 text-[11px] uppercase tracking-widest text-brown-muted">{label}</div>
    </div>
  );
}

export function WallArtSection({ section }: { section: HomepageSection }) {
  return (
    <section
      key={section.sectionKey}
      data-reveal
      className="w-full overflow-hidden border-y-2 border-brown bg-ivory"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 lg:min-h-[560px] xl:min-h-[620px]">
        {/* Left: Padded Cream Editorial Copy */}
        <div className="flex flex-col justify-center px-4 py-12 sm:px-8 sm:py-16 lg:px-14 xl:px-20 2xl:px-24">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.2em] text-brown-muted">
              <span className="inline-block h-3 w-[2px] bg-brown" aria-hidden="true" />
              Canvas, made to live with
            </p>
            <h2 className="mt-3 font-serif text-4xl font-medium leading-[1.06] tracking-[-0.01em] text-brown sm:text-5xl lg:text-[54px]">
              {section.title}
            </h2>
            <p className="mt-3 text-sm font-medium text-brown sm:text-[15px]">
              Rich artwork, wrapped canvas edges, and sizes for the spaces you love.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-brown-muted sm:text-[15px]">
              {section.subtitle ||
                'Explore expressive canvas art designed to bring colour, texture, and a little more life into everyday rooms.'}
            </p>

            <ul className="mt-5 space-y-2 text-sm text-brown">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 shrink-0 text-brown" /> Gallery-wrapped canvas, without an outer frame
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 shrink-0 text-brown" /> Canvas artwork selected for colour and detail
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 shrink-0 text-brown" /> Multiple sizes to suit your wall
              </li>
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link
                href={String(section.content?.ctaLink || '/shop?category=canvas-art')}
                className="inline-flex items-center gap-2.5 rounded-[2px] border border-brown/45 bg-transparent px-5 py-3 text-xs font-medium text-brown transition-colors hover:border-brown hover:bg-champagne/50"
              >
                {String(section.content?.ctaLabel || 'Shop canvas art')}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/shop"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brown underline underline-offset-4 hover:text-terracotta"
              >
                <Heart className="h-3.5 w-3.5" />
                Explore all canvas art
              </Link>
            </div>
          </div>
        </div>

        <div className="relative min-h-[300px] overflow-hidden bg-[#e8dccb] sm:min-h-[420px] lg:min-h-full">
          <img
            src={resolveImageUrl(
              String(
                section.content?.image ||
                  section.content?.highlightImage ||
                  '/images/canvas-art/wall-art-living-room.jpg'
              )
            )}
            alt="Unframed canvas artworks styled in a sunlit modern living room"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
          />
          <div className="absolute bottom-4 left-4 bg-ivory/95 px-3.5 py-1.5 text-[11px] font-medium text-brown shadow-sm backdrop-blur-xs sm:bottom-6 sm:left-6">
            Gallery-wrapped canvas · Unframed by design
          </div>
        </div>
      </div>
    </section>
  );
}

export function CustomFramePromoSection({ section }: { section: HomepageSection }) {
  return (
    <section
      key={section.sectionKey}
      data-reveal
      className="w-full overflow-hidden border-y-2 border-brown bg-ivory"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 lg:min-h-[560px] xl:min-h-[620px]">
        {/* Left: Full-Bleed Edge-to-Edge Workshop Photography */}
        <div className="relative order-2 min-h-[300px] overflow-hidden bg-[#183D34] sm:min-h-[420px] lg:order-1 lg:min-h-full">
          <img
            src={resolveImageUrl(section.content?.image || '/images/custom-frame-studio.jpg')}
            alt="Custom Framing Atelier Bench"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
          />
          <div className="absolute bottom-4 left-4 bg-ivory/95 px-3.5 py-1.5 text-[11px] font-medium text-brown shadow-sm backdrop-blur-xs sm:bottom-6 sm:left-6">
            Solid White Oak &amp; Walnut Moldings · Kala Ghoda Framing Atelier
          </div>
        </div>

        {/* Right: Padded Warm Ivory Editorial Copy */}
        <div className="order-1 flex flex-col justify-center px-4 py-12 sm:px-8 sm:py-16 lg:order-2 lg:px-14 xl:px-20 2xl:px-24">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.2em] text-brown-muted">
              <Frame className="h-3.5 w-3.5 text-brown" />
              Bespoke Atelier Studio
            </p>
            <h2 className="mt-3 font-serif text-4xl font-medium leading-[1.06] tracking-[-0.01em] text-brown sm:text-5xl lg:text-[54px]">
              {section.title}
            </h2>
            <p className="mt-3 text-sm font-medium text-brown sm:text-[15px]">
              Your photograph. Museum cotton mats. Built to dimension in our 2D preview studio.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-brown-muted sm:text-[15px]">
              {section.subtitle}
            </p>

            <div className="mt-5 space-y-2.5">
              {(section.content?.highlights || []).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2.5 text-sm text-brown">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-brown/30 bg-white text-brown">
                    <Check className="h-3 w-3" />
                  </span>
                  {item}
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link
                href={section.content?.ctaLink || '/customize'}
                className="inline-flex items-center gap-2.5 rounded-[2px] border border-brown/45 bg-transparent px-5 py-3 text-xs font-medium text-brown transition-colors hover:border-brown hover:bg-champagne/50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {section.content?.ctaLabel || 'Launch Frame Builder'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brown underline underline-offset-4 hover:text-terracotta"
              >
                See our hardwood craft
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function AuctionHighlightSection({
  section,
  featuredAuction,
}: {
  section: HomepageSection;
  featuredAuction?: Auction;
}) {
  return (
    <section
      id="live-auction"
      key={section.sectionKey}
      data-reveal
      className="editorial-emerald-spotlight relative w-full overflow-hidden border-y border-[#2E594D] py-16 text-ivory sm:py-24"
    >
      <div className="gallery-container">
        {/* Centered Top Hairline Eyebrow */}
        <div className="mb-10 flex items-center justify-center gap-4 text-[10px] font-medium uppercase tracking-[0.26em] text-[#C8D5CE] sm:mb-14">
          <span className="hidden h-px w-12 bg-[#8FA89B]/40 sm:inline-block" />
          <span>III · Canvas Live Auction</span>
          <span className="hidden h-px w-12 bg-[#8FA89B]/40 sm:inline-block" />
        </div>

        {featuredAuction ? (
          <div className="mx-auto grid max-w-[1160px] items-center gap-10 lg:grid-cols-12 lg:gap-14">
            {/* Left: Elevated Framed Collector Poster */}
            <div className="mx-auto w-full max-w-sm lg:col-span-5 lg:max-w-md">
              <div className="overflow-hidden rounded-[2px] border border-[#F7F2E7]/20 bg-[#102B24] shadow-[0_28px_60px_-15px_rgba(0,0,0,0.65)]">
                <div className="relative aspect-[4/5] overflow-hidden bg-[#0E2620]">
                  <img
                    src={resolveImageUrl(getAuctionArtworkImage(featuredAuction))}
                    alt={featuredAuction.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                  />
                  <div className="absolute left-3.5 top-3.5">
                    <span className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#F7F2E7] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#183D34]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#28594B] animate-ping" />
                      {featuredAuction.status === 'live'
                        ? `Live ${featuredAuction.durationDays}-Day Lot`
                        : 'Upcoming Lot'}
                    </span>
                  </div>
                </div>
              </div>
              <p className="mt-3.5 text-center text-[11px] text-[#C5D1CA]">
                {featuredAuction.artworkDetails.artist} · {featuredAuction.artworkDetails.dimensions}
              </p>
            </div>

            {/* Right: Luminous Ivory Editorial Typography & Light Cream CTA */}
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.2em] text-[#C8D5CE]">
                <Gavel className="h-3.5 w-3.5" />
                Featured {featuredAuction.durationDays}-Day Collector Lot
              </p>

              <h2 className="mt-3 font-serif text-4xl font-medium leading-[1.06] tracking-[-0.01em] text-[#F7F2E7] sm:text-5xl lg:text-[56px]">
                {featuredAuction.title}
              </h2>

              <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D8E1DB]">
                {featuredAuction.artworkDetails.medium} · {featuredAuction.totalBidsCount} Verified Bid(s)
              </p>

              <p className="mt-5 font-serif text-2xl font-normal text-[#F7F2E7]/95 sm:text-[30px]">
                {featuredAuction.totalBidsCount > 0 ? 'Current Highest Bid:' : 'Opening Bid:'}{' '}
                <span className="tabular-nums font-medium">
                  {formatINR(
                    featuredAuction.currentHighestBid > 0
                      ? featuredAuction.currentHighestBid
                      : featuredAuction.startingBid
                  )}
                </span>
              </p>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#D5DFDA] sm:text-[15px]">
                {featuredAuction.description}
              </p>

              {/* High-Contrast Ivory Countdown Cards on Emerald */}
              <div className="mt-6 max-w-md rounded-[2px] border border-[#F7F2E7]/20 bg-[#102B24]/70 p-4">
                <p className="mb-2.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8D5CE]">
                  <Clock className="h-3.5 w-3.5" />
                  {featuredAuction.status === 'live' ? 'Bidding Closes In' : 'Opens In'}
                </p>
                <CountdownClock
                  endTime={
                    featuredAuction.status === 'live'
                      ? featuredAuction.endTime
                      : featuredAuction.startTime
                  }
                />
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <Link
                  href={`/auction/${featuredAuction._id}`}
                  className="inline-flex items-center gap-2.5 rounded-[2px] bg-[#F7F2E7] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#183D34] shadow-md transition-colors hover:bg-white"
                >
                  Discover Lot &amp; Place Bid
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/auction"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F7F2E7] underline underline-offset-4 hover:text-white"
                >
                  View Full Auction Calendar
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <p className="mt-4 text-[11px] text-[#A8B8B0]">
                Min bid increment {formatINR(featuredAuction.minimumIncrement)} · Real-time Socket.IO room
                with 2-minute anti-sniping protection.
              </p>
            </div>
          </div>
        ) : (
          <div className="mx-auto grid max-w-[980px] items-center overflow-hidden rounded-[2px] border border-[#F7F2E7]/25 bg-[#102B24]/70 md:grid-cols-2">
            <div className="aspect-[4/3] overflow-hidden bg-[#0E2620]">
              <img
                src="/images/auction-mediterranean-dusk.jpg"
                alt="Dusk Over Siena live auction artwork"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
              />
            </div>
            <div className="p-8 text-center sm:p-12 md:text-left">
              <p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8D5CE]">
                <Gavel className="h-3.5 w-3.5" /> Collector Auction
              </p>
              <h2 className="mt-3 font-serif text-3xl font-medium text-[#F7F2E7] sm:text-4xl">
                {section.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#C8D5CE]">
                {section.subtitle || 'Canvas artwork, transparent bidding, and scheduled collector events.'}
              </p>
              <Link
                href="/auction"
                className="mt-7 inline-flex items-center gap-2 rounded-[2px] bg-[#F7F2E7] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-[#183D34] hover:bg-white"
              >
                View Auction Archive <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Editorial left-title + 2x2 numbered hairline grid mirroring StoryArt's signature "I · WHAT WE CREATE" layout.
 */
export function WhyChooseUsSection({ section }: { section: HomepageSection }) {
  const pillars = section.content?.pillars?.length ? section.content.pillars : FALLBACK_PILLARS;
  return (
    <section
      id="atelier-standards"
      key={section.sectionKey}
      data-reveal
      className="border-y border-border bg-champagne/70 py-16 sm:py-24"
    >
      <div className="gallery-container">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brown-muted">
              I · The Story Art Canvas
            </p>
            <h2 className="mt-3 font-serif text-3xl font-normal leading-[1.1] text-brown sm:text-4xl lg:text-[44px]">
              {section.title}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-brown-muted">
              {section.subtitle || 'Thoughtful art, ready to make your walls feel more like home.'}
            </p>

            <div className="mt-8 grid grid-cols-2 gap-5 border-t border-brown/20 pt-6">
              <div className="col-span-2 grid grid-cols-3 gap-3 text-center text-[10px] font-medium uppercase tracking-wide text-brown-muted">
                <span>Unframed<br />canvas</span>
                <span>Colourful<br />artwork</span>
                <span>Careful<br />delivery</span>
              </div>
            </div>
          </div>

          <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:col-span-8">
            {pillars.map((pillar, idx) => (
              <div key={idx} className="border-t border-brown/20 pt-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brown-muted">
                  0{idx + 1} / Atelier Standard
                </p>
                <h3 className="mt-2 font-serif text-xl font-medium text-brown">{pillar.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-brown-muted">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function TestimonialsSection({ section }: { section: HomepageSection }) {
  const quotes = section.content?.quotes?.length ? section.content.quotes : FALLBACK_QUOTES;
  return (
    <section key={section.sectionKey} data-reveal className="editorial-dashed-divider py-16 sm:py-20">
      <div className="gallery-container">
        <SectionHeading
          eyebrow="Patron Reflections"
          title={section.title}
          subtitle={section.subtitle}
          align="left"
        />
        <div className="grid gap-8 md:grid-cols-3">
          {quotes.map((item, idx) => (
            <blockquote
              key={idx}
              className="flex flex-col justify-between border-l-2 border-brown bg-[#FBF9F4] py-4 pl-5 pr-4"
            >
              <p className="font-serif text-xl italic leading-relaxed text-brown">
                &ldquo;{item.quote}&rdquo;
              </p>
              <footer className="mt-6 pt-3">
                <div className="text-sm font-semibold text-brown">{item.author}</div>
                <div className="text-xs text-brown-muted">{item.location}</div>
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SocialGallerySection({ section }: { section: HomepageSection }) {
  const images = section.content?.images?.length ? section.content.images : FALLBACK_SOCIAL_IMAGES;
  return (
    <section
      key={section.sectionKey}
      data-reveal
      className="border-t border-border bg-champagne/40 py-16 sm:py-20"
    >
      <div className="gallery-container">
        <SectionHeading
          eyebrow="@storyart.gallery"
          title={section.title}
          subtitle={section.subtitle}
          align="left"
        />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {images.map((img, idx) => (
            <div
              key={idx}
              className="group relative aspect-square overflow-hidden rounded-[2px] border border-border bg-white"
            >
              <img
                src={resolveImageUrl(img.src)}
                alt={img.caption}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-brown/85 via-transparent to-transparent p-4 opacity-0 transition-opacity group-hover:opacity-100">
                <div className="flex items-center gap-1.5 text-xs text-ivory">
                  <Instagram className="h-3.5 w-3.5" />
                  <span>{img.caption}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function NewsletterSection({
  section,
  email,
  busy,
  onEmailChange,
  onSubmit,
}: {
  section: HomepageSection;
  email: string;
  busy: boolean;
  onEmailChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <section id="collector-journal" key={section.sectionKey} data-reveal className="py-16 sm:py-20">
      <div className="gallery-container">
        <div className="mx-auto max-w-4xl rounded-[3px] border border-border bg-[#FBF9F4] px-6 py-12 text-center shadow-card sm:px-14 sm:py-14">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brown-muted">
            Private Collector List
          </p>
          <h2 className="mt-3 font-serif text-3xl font-normal text-brown sm:text-4xl">
            {section.title}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-brown-muted sm:text-base">
            {section.subtitle ||
              'Receive private previews of upcoming auctions, limited edition releases, and interior framing notes.'}
          </p>
          <form
            onSubmit={onSubmit}
            className="mx-auto mt-7 flex max-w-md flex-col gap-3 sm:flex-row"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              placeholder={section.content?.placeholder || 'Enter your email address'}
              className="h-11 w-full min-w-0 rounded-[3px] border border-border bg-white px-4 text-sm text-brown placeholder:text-brown-soft focus:border-brown focus:outline-none sm:flex-1"
            />
            <Button type="submit" disabled={busy} className="w-full sm:w-auto">
              {busy ? 'Joining...' : section.content?.buttonLabel || 'Subscribe'}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
