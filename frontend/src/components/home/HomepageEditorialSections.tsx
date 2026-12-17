'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Clock,
  Frame,
  Gavel,
  Instagram,
  Sparkles,
} from 'lucide-react';
import { Badge, Button, SectionHeading } from '@/components/ui/primitives';
import { formatINR, resolveImageUrl } from '@/lib/utils';
import { Auction, HomepageSection } from '@/types';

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
        {val.toLocaleString('en-IN')}
        <span className="text-terracotta">{suffix}</span>
      </div>
      <div className="mt-1 text-[11px] uppercase tracking-widest text-brown-muted">{label}</div>
    </div>
  );
}

export function WallArtSection({ section }: { section: HomepageSection }) {
  return (
    <section key={section.sectionKey} data-reveal className="editorial-dashed-divider py-16 sm:py-20">
      <div className="gallery-container">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brown-muted">
              Signature Wall Art
            </p>
            <h2 className="mt-3 font-serif text-3xl font-normal text-brown sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              {section.title}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-brown-muted sm:text-base">
              {section.subtitle ||
                'Oversized gallery-wrapped Belgian linen canvases and harmonious triptychs designed to anchor dining rooms, quiet studies, and master suites.'}
            </p>
            <ul className="mt-6 space-y-2.5 border-t border-border pt-5 text-sm text-brown">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-brown" /> Hand-stretched kiln-dried timber frames
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-brown" /> 100-year UV pigment color stability
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-brown" /> Ready-to-hang gallery French cleats included
              </li>
            </ul>
            <Link href={section.content?.ctaLink || '/shop?category=wall-art'} className="mt-7 inline-block">
              <Button>
                {section.content?.ctaLabel || 'Browse Wall Art'} <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[2px] border-y-[12px] border-brown bg-brown shadow-card">
              <div className="aspect-[4/3] overflow-hidden bg-champagne">
                <img
                  src={resolveImageUrl(
                    section.content?.highlightImage || '/images/canvas-earth-horizon.jpg'
                  )}
                  alt="Premium wall art collection"
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
              </div>
            </div>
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
      className="border-y border-border bg-champagne/65 py-16 sm:py-20"
    >
      <div className="gallery-container">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="order-2 lg:order-1 lg:col-span-6">
            <div className="overflow-hidden rounded-[2px] border-y-[12px] border-brown bg-brown shadow-card">
              <div className="aspect-square overflow-hidden bg-ivory">
                <img
                  src={resolveImageUrl(section.content?.image || '/images/custom-frame-studio.jpg')}
                  alt="Custom Framing Atelier Bench"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
          <div className="order-1 lg:order-2 lg:col-span-6">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-brown-muted">
              <Frame className="h-4 w-4 text-brown" /> Bespoke Atelier Tool
            </div>
            <h2 className="mt-3 font-serif text-3xl font-normal text-brown sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              {section.title}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-brown-muted sm:text-base">
              {section.subtitle}
            </p>
            <div className="mt-6 space-y-3 border-t border-brown/20 pt-5">
              {(section.content?.highlights || []).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2.5 text-sm text-brown">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-brown/30 bg-white text-brown">
                    <Check className="h-3 w-3" />
                  </span>
                  {item}
                </div>
              ))}
            </div>
            <Link href={section.content?.ctaLink || '/customize'} className="mt-8 inline-block">
              <Button size="lg">
                <Sparkles className="h-4 w-4" />
                {section.content?.ctaLabel || 'Launch Frame Builder'}
              </Button>
            </Link>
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
      className="bg-ivory py-16 sm:py-20"
    >
      <div className="gallery-container">
        <SectionHeading
          eyebrow="Exclusive Seven Days Live Auction"
          title={section.title}
          subtitle={section.subtitle}
          align="left"
          action={
            <Link href="/auction">
              <Button variant="outline" size="sm">
                View Auction Calendar
              </Button>
            </Link>
          }
        />

        {featuredAuction ? (
          <div className="grid items-center gap-8 rounded-[3px] border border-border bg-[#FBF9F4] p-6 shadow-card sm:p-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="relative aspect-square overflow-hidden rounded-[2px] border-y-[10px] border-brown bg-brown">
                <img
                  src={resolveImageUrl(featuredAuction.mainImage)}
                  alt={featuredAuction.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-3 top-3">
                  <Badge variant={featuredAuction.status === 'live' ? 'default' : 'sage'}>
                    {featuredAuction.status === 'live' ? 'Live 7-Day Auction' : 'Upcoming Lot'}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-wider text-brown-muted">
                <span>{featuredAuction.artworkDetails.artist}</span>
                <span>·</span>
                <span>{featuredAuction.artworkDetails.medium}</span>
                <span>·</span>
                <span>{featuredAuction.artworkDetails.dimensions}</span>
              </div>
              <h3 className="mt-3 font-serif text-3xl font-normal text-brown sm:text-4xl">
                {featuredAuction.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-brown-muted">
                {featuredAuction.description}
              </p>

              <div className="mt-6 grid gap-5 rounded-[2px] border border-border bg-ivory p-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs uppercase tracking-widest text-brown-muted">
                    {featuredAuction.totalBidsCount > 0 ? 'Current Highest Bid' : 'Opening Bid'}
                  </p>
                  <p className="mt-1 font-serif text-3xl font-semibold tabular-nums text-brown">
                    {formatINR(
                      featuredAuction.currentHighestBid > 0
                        ? featuredAuction.currentHighestBid
                        : featuredAuction.startingBid
                    )}
                  </p>
                  <p className="mt-1 text-xs text-brown-muted">
                    {featuredAuction.totalBidsCount} verified bid(s) · Min increment{' '}
                    {formatINR(featuredAuction.minimumIncrement)}
                  </p>
                </div>
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs uppercase tracking-widest text-brown-muted">
                    <Clock className="h-3.5 w-3.5 text-brown" />
                    {featuredAuction.status === 'live' ? 'Closes In' : 'Opens In'}
                  </p>
                  <CountdownClock
                    endTime={
                      featuredAuction.status === 'live'
                        ? featuredAuction.endTime
                        : featuredAuction.startTime
                    }
                  />
                </div>
              </div>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link href={`/auction/${featuredAuction._id}`}>
                  <Button size="lg">
                    <Gavel className="h-4 w-4" />
                    Place Bid Now
                  </Button>
                </Link>
                <Link href="/auction">
                  <Button variant="outline" size="lg">
                    View All Auctions
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-[3px] border border-border bg-[#FBF9F4] p-10 text-center">
            <p className="font-serif text-2xl text-brown">
              Next Seven Days Live Auction Curating Soon
            </p>
            <Link href="/auction" className="mt-4 inline-block">
              <Button variant="outline">View Auction Archive</Button>
            </Link>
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
  const pillars = section.content?.pillars || [];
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
              I · The StoryArt Standard
            </p>
            <h2 className="mt-3 font-serif text-3xl font-normal leading-[1.1] text-brown sm:text-4xl lg:text-[44px]">
              {section.title}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-brown-muted">
              {section.subtitle ||
                'Museum-grade materials shaped around your photographs, walls, and private collections.'}
            </p>

            <div className="mt-8 grid grid-cols-2 gap-5 border-t border-brown/20 pt-6">
              <AnimatedStat target={4800} suffix="+" label="Frames Crafted" />
              <AnimatedStat target={19000} suffix="+" label="Pin Codes" />
              <AnimatedStat target={300} suffix=" DPI" label="Print Spec" />
              <AnimatedStat target={99} suffix="%" label="Safe Delivery" />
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
  const quotes = section.content?.quotes || [];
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
  const images = section.content?.images || [];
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
            {section.subtitle}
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
              className="h-11 flex-1 rounded-[3px] border border-border bg-white px-4 text-sm text-brown placeholder:text-brown-soft focus:border-brown focus:outline-none"
            />
            <Button type="submit" disabled={busy}>
              {busy ? 'Joining...' : section.content?.buttonLabel || 'Subscribe'}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
