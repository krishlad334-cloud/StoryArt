'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useScroll, useSpring } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Clock,
  FileDown,
  Frame,
  Gavel,
  ShoppingBag,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';
import { formatINR, resolveImageUrl } from '@/lib/utils';
import { Auction, HomepageSection } from '@/types';

const FRAME_SWATCHES = [
  { name: 'White Oak', hex: '#C9A87C', mat: '#F7F2E7' },
  { name: 'Walnut', hex: '#5B4031', mat: '#EDE5D4' },
  { name: 'Champagne Brass', hex: '#B99B6B', mat: '#FBF9F4' },
];

const MARQUEE_ITEMS = [
  'Museum-Grade Solid White Oak',
  'Seven Days Live Collector Auction',
  'Hand-Textured Impasto Canvases',
  'Interactive 2D Custom Frame Studio',
  'Acid-Free 8-Ply Cotton Mats',
  'Instant 300 DPI Digital Printables',
  'Insured Pan-India Art Delivery',
];

const SECTION_ANCHORS = [
  { href: '#featured-collections', label: 'Curated series' },
  { href: '#bestsellers', label: 'Best-selling frames' },
  { href: '#atelier-standards', label: 'The StoryArt craft' },
  { href: '#live-auction', label: '7-day live auction' },
  { href: '#collector-journal', label: 'Collector journal' },
];

function MiniAuctionCountdown({ endTime }: { endTime: string }) {
  const [label, setLabel] = useState('--d --h --m');

  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, new Date(endTime).getTime() - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff / 3600000) % 24);
      const m = Math.floor((diff / 60000) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setLabel(
        `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endTime]);

  return <span className="font-mono text-xs font-semibold tabular-nums text-brown">{label}</span>;
}

export function ScrollProgressHairline() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 160, damping: 28, restDelta: 0.001 });

  return (
    <motion.div
      style={{ scaleX }}
      className="fixed left-0 right-0 top-0 z-[60] h-[2.5px] origin-left bg-brown"
      aria-hidden="true"
    />
  );
}

export function AnimatedHeroExhibition({
  section,
  liveAuction,
  heroParallaxRef,
}: {
  section: HomepageSection;
  liveAuction?: Auction;
  heroParallaxRef: React.RefObject<HTMLImageElement | null>;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [swatchIdx, setSwatchIdx] = useState(0);
  const activeSwatch = FRAME_SWATCHES[swatchIdx];

  const heroTitle = section.title || 'Every Frame Tells a Story';
  const heroImg = section.content?.heroImage || '/images/hero-gallery.jpg';

  return (
    <div ref={stageRef}>
      {/* Editorial StoryArt Exhibition Hero */}
      <section className="bg-ivory pt-6 pb-10 sm:pt-10 sm:pb-14 lg:pt-12 lg:pb-16">
        <div className="gallery-container">
          {/* Top Breadcrumb / Eyebrow */}
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="text-[11px] font-medium uppercase tracking-[0.2em] text-brown-muted"
          >
            {section.content?.eyebrow || 'Curated Gallery & Fine Framing Atelier'}
          </motion.p>

          {/* Editorial Italic Display Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="mt-3 max-w-5xl font-serif text-4xl font-normal italic leading-[1.03] tracking-[-0.02em] text-brown sm:mt-4 sm:text-6xl lg:text-[66px] 2xl:text-[74px]"
          >
            {heroTitle}
          </motion.h1>

          {/* Two-Column Gallery Composition */}
          <div className="mt-6 grid items-start gap-8 sm:mt-10 lg:grid-cols-12 lg:gap-12 2xl:gap-16">
            {/* Left: Botanical-Green Matte Framed Exhibition Image */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.12 }}
              className="lg:col-span-6"
            >
              <div className="overflow-hidden rounded-[2px] border-y-[12px] border-brown bg-brown shadow-card">
                <div className="aspect-[16/10] overflow-hidden bg-champagne/40">
                  <img
                    ref={heroParallaxRef}
                    src={resolveImageUrl(heroImg)}
                    alt={section.content?.heroCaption || 'StoryArt curated framed canvas gallery'}
                    className="h-[106%] w-full -translate-y-[3%] object-cover transition-transform duration-700 hover:scale-[1.03]"
                  />
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-brown-muted">
                {section.content?.heroCaption ||
                  'Museum framing exhibition · Solid white oak, brushed brass, and archival linen canvas.'}
              </p>
            </motion.div>

            {/* Right: Calm Editorial Copy + Deep Forest CTA */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.22 }}
              className="flex flex-col justify-center lg:col-span-6 lg:pl-4 2xl:pl-8"
            >
              <h2 className="max-w-xl font-serif text-3xl font-normal leading-[1.14] tracking-[-0.015em] text-brown sm:text-4xl lg:text-[42px] 2xl:text-[46px]">
                Artworks framed with enduring stillness.
              </h2>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-brown-muted sm:text-base">
                {section.subtitle ||
                  'Hand-crafted timber and champagne brass framing, original textured impasto canvases, custom portrait framing in our interactive 2D atelier, and curated collector editions.'}
              </p>

              <p className="mt-3 max-w-xl text-sm leading-relaxed text-brown-muted sm:text-[15px]">
                Every piece arrives museum-mounted on acid-free cotton mat board with insured
                pan-India courier delivery — alongside instant high-resolution digital print
                editions and weekly Seven Days Live Auctions.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link href={section.content?.primaryCtaLink || '/shop'}>
                  <Button size="lg">
                    {section.content?.primaryCtaLabel || 'Explore the Collection'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href={section.content?.secondaryCtaLink || '/collections'}>
                  <Button variant="outline" size="lg">
                    {section.content?.secondaryCtaLabel || 'View Collections'}
                  </Button>
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-4 text-xs">
                <Link
                  href="/customize"
                  className="inline-flex items-center gap-1.5 font-medium text-brown underline underline-offset-4 hover:text-terracotta"
                >
                  Commission a bespoke frame
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/auction"
                  className="inline-flex items-center gap-1.5 font-medium text-brown underline underline-offset-4 hover:text-terracotta"
                >
                  Enter 7-Day Live Auction
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </motion.div>
          </div>

          {/* Centered Section Jump Navigation Strip */}
          <nav
            aria-label="Homepage sections"
            className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-2.5 border-y border-border py-3.5 text-xs font-medium text-brown sm:mt-16"
          >
            {SECTION_ANCHORS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex items-center gap-1.5 text-brown-muted transition-colors hover:text-brown"
              >
                <span>{item.label}</span>
                <ArrowDown className="h-3 w-3 text-brown-soft" />
              </a>
            ))}
          </nav>
        </div>
      </section>

      {/* Subtle Parchment Exhibition Ribbon */}
      <div className="overflow-hidden border-y border-border bg-champagne/60 py-2.5">
        <motion.div
          animate={{ x: ['0%', '-50%'] }}
          transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
          className="flex w-max items-center gap-8 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.22em] text-brown-muted"
        >
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((label, idx) => (
            <span key={idx} className="inline-flex items-center gap-8">
              <span>{label}</span>
              <span className="h-1 w-1 rounded-full bg-brown/50" />
            </span>
          ))}
        </motion.div>
      </div>

      {/* Interactive "Explore & Launch Every Atelier Studio" 4-Pillar Deck */}
      <section className="border-b border-border bg-champagne/45 py-14 sm:py-16">
        <div className="gallery-container">
          <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brown-muted">
                Atelier Modules
              </p>
              <h2 className="mt-1.5 font-serif text-3xl font-normal text-brown sm:text-4xl">
                Explore &amp; Launch Every Atelier Studio
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-brown-muted sm:text-sm">
              Preview museum molding finishes live, step into the Seven Days Live Auction, browse
              framed works, or download 300 DPI print masters.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {/* Card 1: Curated Gallery Shop */}
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col justify-between rounded-[3px] border border-border bg-[#FBF9F4] p-5 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[2px] bg-champagne/70 text-brown">
                    <ShoppingBag className="h-5 w-5" />
                  </span>
                  <Badge variant="champagne">Physical &amp; Framed</Badge>
                </div>
                <h3 className="mt-4 font-serif text-2xl font-normal text-brown">
                  Curated Gallery Shop
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-brown-muted">
                  Filter wall art, oak &amp; walnut frames, brushed metal profiles, acrylic floats,
                  and tactile canvases.
                </p>
              </div>
              <Link href="/shop" className="mt-5 block">
                <Button variant="outline" size="sm" className="w-full">
                  Open Shop <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </motion.div>

            {/* Card 2: Interactive Custom Frame Preview */}
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col justify-between rounded-[3px] border border-border bg-[#FBF9F4] p-5 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[2px] bg-champagne/70 text-brown">
                    <Frame className="h-5 w-5" />
                  </span>
                  <Badge variant="terracotta">Interactive 2D</Badge>
                </div>
                <h3 className="mt-4 font-serif text-2xl font-normal text-brown">
                  Custom Frame Builder
                </h3>

                {/* Live Interactive Mini Frame Swatch Switcher */}
                <div className="mt-3 flex items-center gap-3 rounded-[2px] border border-border/60 bg-ivory p-2.5">
                  <div
                    style={{
                      borderColor: activeSwatch.hex,
                      backgroundColor: activeSwatch.mat,
                    }}
                    className="h-14 w-12 shrink-0 border-[5px] p-1.5 shadow-sm transition-colors duration-300"
                  >
                    <img
                      src="/images/nature-misty-meadow.jpg"
                      alt="Mini custom preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-brown">
                      {activeSwatch.name}
                    </div>
                    <div className="mt-1.5 flex gap-1.5">
                      {FRAME_SWATCHES.map((sw, idx) => (
                        <button
                          key={sw.name}
                          type="button"
                          onClick={() => setSwatchIdx(idx)}
                          aria-label={`Preview ${sw.name} frame`}
                          style={{ backgroundColor: sw.hex }}
                          className={`h-5 w-5 rounded-full border transition-transform ${
                            swatchIdx === idx
                              ? 'scale-110 border-brown ring-2 ring-brown/30'
                              : 'border-black/15 opacity-80'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <Link href="/customize" className="mt-5 block">
                <Button size="sm" className="w-full">
                  Launch Frame Studio <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </motion.div>

            {/* Card 3: Seven Days Live Auction */}
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col justify-between rounded-[3px] border border-brown/35 bg-white p-5 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[2px] bg-brown text-ivory">
                    <Gavel className="h-5 w-5" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-[2px] bg-brown px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ivory">
                    <span className="h-1.5 w-1.5 rounded-full bg-ivory animate-ping" />
                    Live 7-Day
                  </span>
                </div>
                <h3 className="mt-4 font-serif text-2xl font-normal text-brown">
                  Live Art Auction
                </h3>
                {liveAuction ? (
                  <div className="mt-2.5 space-y-1 text-xs">
                    <p className="line-clamp-1 font-medium text-brown">{liveAuction.title}</p>
                    <p className="text-brown-muted">
                      Highest Bid:{' '}
                      <strong className="text-brown">
                        {formatINR(
                          liveAuction.currentHighestBid > 0
                            ? liveAuction.currentHighestBid
                            : liveAuction.startingBid
                        )}
                      </strong>
                    </p>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <Clock className="h-3.5 w-3.5 text-brown" />
                      <MiniAuctionCountdown endTime={liveAuction.endTime} />
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-brown-muted">
                    Real-time Socket.IO collector bidding with 2-minute anti-sniping protection.
                  </p>
                )}
              </div>
              <Link
                href={liveAuction ? `/auction/${liveAuction._id}` : '/auction'}
                className="mt-5 block"
              >
                <Button size="sm" className="w-full">
                  Enter Bidding Room <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </motion.div>

            {/* Card 4: Instant Digital Masters */}
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col justify-between rounded-[3px] border border-border bg-[#FBF9F4] p-5 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[2px] bg-champagne/70 text-brown">
                    <FileDown className="h-5 w-5" />
                  </span>
                  <Badge variant="sage">Instant 300 DPI</Badge>
                </div>
                <h3 className="mt-4 font-serif text-2xl font-normal text-brown">
                  Digital Art Templates
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-brown-muted">
                  Download high-resolution archival print masters immediately after verified
                  payment with personal or studio licenses.
                </p>
              </div>
              <Link href="/shop?category=digital-templates" className="mt-5 block">
                <Button variant="outline" size="sm" className="w-full">
                  Browse Digital Art <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </motion.div>
          </div>
        </div>
      </section>
    </div>
  );
}
