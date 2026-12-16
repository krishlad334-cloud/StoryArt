'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  FileDown,
  Frame,
  Gavel,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';
import { formatINR, resolveImageUrl } from '@/lib/utils';
import { Auction, HomepageSection } from '@/types';

const FRAME_SWATCHES = [
  { name: 'White Oak', hex: '#C9A87C', mat: '#F6F1E6' },
  { name: 'Walnut', hex: '#5B4031', mat: '#EFE7DA' },
  { name: 'Champagne Brass', hex: '#D4B684', mat: '#FAF7F0' },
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

function MiniAuctionCountdown({ endTime }: { endTime: string }) {
  const [label, setLabel] = useState('--d --h --m');

  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, new Date(endTime).getTime() - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff / 3600000) % 24);
      const m = Math.floor((diff / 60000) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setLabel(`${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`);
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
      className="fixed left-0 right-0 top-0 z-[60] h-[2.5px] origin-left bg-terracotta"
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
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start start', 'end start'],
  });

  const floatingLeftY = useTransform(scrollYProgress, [0, 1], [0, -34]);
  const floatingRightY = useTransform(scrollYProgress, [0, 1], [0, 26]);

  const [swatchIdx, setSwatchIdx] = useState(0);
  const activeSwatch = FRAME_SWATCHES[swatchIdx];

  const heroTitle = section.title || 'Every Frame Tells a Story';
  const words = heroTitle.split(' ');
  const heroImg = section.content?.heroImage || '/images/hero-gallery.jpg';

  return (
    <div ref={stageRef}>
      {/* Opening Animated Gallery Hero */}
      <section className="relative overflow-hidden border-b border-border bg-ivory">
        {/* Soft warm architectural ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-champagne/50 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-20 h-80 w-80 rounded-full bg-terracotta/15 blur-3xl"
        />

        <div className="gallery-container relative grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20">
          {/* Left Typography Choreography */}
          <div className="lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex items-center gap-2 rounded-[2px] border border-terracotta/40 bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-terracotta"
            >
              <Sparkles className="h-3 w-3" />
              {section.content?.eyebrow || 'Curated Gallery & Framing Atelier'}
            </motion.div>

            <h1 className="mt-5 font-serif text-4xl font-medium leading-[1.05] text-brown sm:text-5xl lg:text-6xl">
              {words.map((word, idx) => (
                <motion.span
                  key={`${word}-${idx}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.08 + idx * 0.07, ease: 'easeOut' }}
                  className="mr-[0.24em] inline-block"
                >
                  {word}
                </motion.span>
              ))}
            </h1>

            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.75, delay: 0.35, ease: 'easeOut' }}
              className="mt-4 h-[2px] w-24 origin-left bg-terracotta"
            />

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mt-5 max-w-lg text-base leading-relaxed text-brown-muted sm:text-lg"
            >
              {section.subtitle ||
                'Museum-grade solid timber & champagne brass framing, original textured canvases, custom photo framing, and our weekly Seven Days Live Auction.'}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.4 }}
              className="mt-8 flex flex-wrap items-center gap-3.5"
            >
              <Link href={section.content?.primaryCtaLink || '/shop'}>
                <Button size="lg">
                  {section.content?.primaryCtaLabel || 'Shop Now'}{' '}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href={section.content?.secondaryCtaLink || '/collections'}>
                <Button variant="outline" size="lg">
                  {section.content?.secondaryCtaLabel || 'Explore Collections'}
                </Button>
              </Link>
              <Link href="/auction">
                <Button variant="secondary" size="lg">
                  <Gavel className="h-4 w-4 text-terracotta" />
                  Live Auction
                </Button>
              </Link>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.55 }}
              className="mt-10 grid grid-cols-3 gap-4 border-t border-border pt-6 text-xs text-brown-muted"
            >
              <div>
                <div className="font-serif text-lg font-semibold text-brown">100% Archival</div>
                <p className="mt-0.5">Acid-free cotton mats</p>
              </div>
              <div>
                <div className="font-serif text-lg font-semibold text-brown">Pan-India</div>
                <p className="mt-0.5">Insured crated courier</p>
              </div>
              <div>
                <div className="font-serif text-lg font-semibold text-brown">Live 7-Day</div>
                <p className="mt-0.5">Real-time bidding</p>
              </div>
            </motion.div>
          </div>

          {/* Right Layered Gallery Frame Stage */}
          <div className="relative lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, clipPath: 'inset(6% 0% 6% 0%)' }}
              animate={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="relative aspect-[16/10] overflow-hidden rounded-[4px] border border-border bg-champagne/40 shadow-elevated"
            >
              <img
                ref={heroParallaxRef}
                src={resolveImageUrl(heroImg)}
                alt={section.content?.heroCaption || 'STORY ART curated framed canvas diptych'}
                className="h-[108%] w-full -translate-y-[4%] object-cover"
              />
              <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-white/60 bg-ivory/95 px-4 py-2.5 backdrop-blur-sm xl:left-44">
                <span className="text-xs font-medium text-brown">
                  {section.content?.heroCaption ||
                    'Atelier Diptych in Natural White Oak & Brushed Brass'}
                </span>
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-terracotta hover:underline"
                >
                  View Series <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </motion.div>

            {/* Floating Artwork Accent Cards (Desktop) */}
            <motion.div
              style={{ y: floatingLeftY }}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, delay: 0.45 }}
              className="hidden xl:block"
            >
              <Link
                href="/product/terracotta-horizon-impasto-canvas"
                className="absolute -bottom-6 -left-6 w-44 overflow-hidden rounded-[4px] border border-border bg-white p-2 shadow-elevated transition-transform hover:-translate-y-1"
              >
                <img
                  src="/images/impasto-terracotta-oak.jpg"
                  alt="Terracotta Horizon Impasto"
                  className="aspect-square w-full rounded-[2px] object-cover"
                />
                <div className="pt-2 text-[11px]">
                  <div className="truncate font-serif font-semibold text-brown">
                    Terracotta Horizon
                  </div>
                  <div className="text-brown-muted">Solid White Oak</div>
                </div>
              </Link>
            </motion.div>

            <motion.div
              style={{ y: floatingRightY }}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, delay: 0.55 }}
              className="hidden xl:block"
            >
              <Link
                href="/product/olive-sage-botanical-giclee-print"
                className="absolute -right-5 -top-6 w-40 overflow-hidden rounded-[4px] border border-border bg-white p-2 shadow-elevated transition-transform hover:-translate-y-1"
              >
                <img
                  src="/images/botanical-sage-brass.jpg"
                  alt="Olive & Sage Botanical"
                  className="aspect-square w-full rounded-[2px] object-cover"
                />
                <div className="pt-2 text-[11px]">
                  <div className="truncate font-serif font-semibold text-brown">
                    Botanical Giclée
                  </div>
                  <div className="text-brown-muted">Champagne Brass</div>
                </div>
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Smooth Continuous Craftsmanship Exhibition Ribbon */}
      <div className="overflow-hidden border-b border-border bg-champagne/45 py-3">
        <motion.div
          animate={{ x: ['0%', '-50%'] }}
          transition={{ duration: 32, repeat: Infinity, ease: 'linear' }}
          className="flex w-max items-center gap-8 whitespace-nowrap text-xs font-medium uppercase tracking-[0.22em] text-brown"
        >
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((label, idx) => (
            <span key={idx} className="inline-flex items-center gap-8">
              <span>{label}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-terracotta" />
            </span>
          ))}
        </motion.div>
      </div>

      {/* Interactive "Run Every Experience" 4-Pillar Deck */}
      <section className="border-b border-border bg-white/75 py-14 sm:py-16">
        <div className="gallery-container">
          <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-terracotta">
                Interactive Gallery Experiences
              </p>
              <h2 className="mt-1.5 font-serif text-3xl font-medium text-brown sm:text-4xl">
                Explore &amp; Launch Every Atelier Studio
              </h2>
            </div>
            <p className="max-w-md text-xs text-brown-muted sm:text-sm">
              Try our live frame tone preview, step into the Seven Days Live Auction, browse physical
              works, or download instant print masters.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {/* Card 1: Curated Gallery Shop */}
            <motion.div
              whileHover={{ y: -5 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col justify-between rounded-[4px] border border-border bg-white p-5 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[3px] bg-ivory text-terracotta">
                    <ShoppingBag className="h-5 w-5" />
                  </span>
                  <Badge variant="champagne">Physical &amp; Framed</Badge>
                </div>
                <h3 className="mt-4 font-serif text-2xl font-medium text-brown">
                  Curated Gallery Shop
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-brown-muted">
                  Filter wall art, oak &amp; walnut frames, champagne metal profiles, acrylic floats,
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
              whileHover={{ y: -5 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col justify-between rounded-[4px] border border-border bg-white p-5 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[3px] bg-ivory text-terracotta">
                    <Frame className="h-5 w-5" />
                  </span>
                  <Badge variant="terracotta">Interactive 2D</Badge>
                </div>
                <h3 className="mt-4 font-serif text-2xl font-medium text-brown">
                  Custom Frame Builder
                </h3>

                {/* Live Interactive Mini Frame Swatch Switcher */}
                <div className="mt-3 flex items-center gap-3 rounded-[3px] bg-ivory p-2.5">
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
                              ? 'scale-110 border-brown ring-2 ring-terracotta/50'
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
              whileHover={{ y: -5 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col justify-between rounded-[4px] border border-terracotta/60 bg-ivory/70 p-5 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[3px] bg-white text-terracotta">
                    <Gavel className="h-5 w-5" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-[2px] bg-terracotta px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                    Live 7-Day
                  </span>
                </div>
                <h3 className="mt-4 font-serif text-2xl font-medium text-brown">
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
                      <Clock className="h-3.5 w-3.5 text-terracotta" />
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
                <Button variant="terracotta" size="sm" className="w-full">
                  Enter Bidding Room <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </motion.div>

            {/* Card 4: Instant Digital Masters */}
            <motion.div
              whileHover={{ y: -5 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col justify-between rounded-[4px] border border-border bg-white p-5 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[3px] bg-ivory text-[#5C7A52]">
                    <FileDown className="h-5 w-5" />
                  </span>
                  <Badge variant="sage">Instant 300 DPI</Badge>
                </div>
                <h3 className="mt-4 font-serif text-2xl font-medium text-brown">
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
