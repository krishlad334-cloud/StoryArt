'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { ArrowDown, ArrowRight, KeyRound } from 'lucide-react';
import { resolveImageUrl } from '@/lib/utils';
import { HomepageSection } from '@/types';

interface HeroSlide {
  src: string;
  title: string;
  credit: string;
}

const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    src: '/images/hero-gallery.jpg',
    title: 'Atelier Diptych in Natural Oak',
    credit: 'Story Art Exhibition Series',
  },
  {
    src: '/images/auction-mediterranean-dusk.jpg',
    title: 'Dusk Over Siena — Original Oil',
    credit: 'Seven Days Live Collector Collection',
  },
  {
    src: '/images/custom-frame-studio.jpg',
    title: 'Kala Ghoda Studio Bench',
    credit: 'Hand-Joined Timber & Brass Framing',
  },
  {
    src: '/images/canvas-earth-horizon.jpg',
    title: 'Raw Linen & Sienna Earth',
    credit: 'Hand-Textured Belgian Linen Canvas',
  },
  {
    src: '/images/vintage-colonnade-walnut.jpg',
    title: 'Mediterranean Colonnade Etching',
    credit: 'Archival Dark Walnut Gallery Frame',
  },
];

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
  heroParallaxRef,
}: {
  section: HomepageSection;
  heroParallaxRef: React.RefObject<HTMLDivElement | null>;
}) {
  const prefersReducedMotion = useReducedMotion();
  const heroTitle = section.title || 'Every Frame Tells a Story';
  const heroSubtitle =
    section.subtitle ||
    'Step into STORY ART, where solid timber frames, fine canvases, and collector auctions bring quiet character to every room.';
  const primaryCtaLabel =
    !section.content?.primaryCtaLabel || section.content.primaryCtaLabel === 'Shop Now'
      ? 'Step into the gallery'
      : section.content.primaryCtaLabel;
  const primaryCtaLink = section.content?.primaryCtaLink || '/shop';
  const primaryImg = section.content?.heroImage;

  const slides = useMemo(() => {
    if (!primaryImg) return DEFAULT_HERO_SLIDES;
    const withoutDuplicate = DEFAULT_HERO_SLIDES.filter((s) => s.src !== primaryImg);
    return [
      {
        src: primaryImg,
        title: section.content?.heroCaption || 'Atelier Exhibition',
        credit: 'Story Art Curated Gallery',
      },
      ...withoutDuplicate,
    ];
  }, [primaryImg, section.content?.heroCaption]);

  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion || slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [prefersReducedMotion, slides.length]);

  const currentSlide = slides[activeIdx % slides.length];

  return (
    <section className="relative w-full overflow-hidden bg-[#122E26]">
      {/* Subtle filmstrip perforated rule across top seam */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-20 h-[3px] w-full opacity-50"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(247,242,231,0.55) 0 6px, transparent 6px 12px)',
        }}
      />

      {/* Full-Bleed Auto-Cycling Artwork Canvas with Smooth Crossfade & Ken Burns Motion */}
      <div
        ref={heroParallaxRef}
        className="pointer-events-none absolute -top-6 bottom-0 left-0 right-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
        <AnimatePresence initial={false} mode="sync">
          <motion.div
            key={currentSlide.src}
            initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 1.07 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: prefersReducedMotion ? 0.3 : 1.35, ease: 'easeOut' },
              scale: { duration: prefersReducedMotion ? 0.01 : 6.2, ease: 'easeOut' },
            }}
            className="absolute inset-0 h-full w-full will-change-transform"
          >
            <img
              src={resolveImageUrl(currentSlide.src)}
              alt={currentSlide.title}
              className="h-full w-full object-cover object-center"
            />
          </motion.div>
        </AnimatePresence>

        {/* Left-to-Right Deep Botanical Emerald Atmospheric Gradient Scrim */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(16, 44, 37, 0.94) 0%, rgba(19, 51, 43, 0.84) 36%, rgba(22, 57, 49, 0.48) 64%, rgba(16, 44, 37, 0.16) 100%)',
          }}
        />
        {/* Bottom Subtle Vignette */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, rgba(13, 36, 30, 0.78) 0%, rgba(13, 36, 30, 0.15) 38%, rgba(13, 36, 30, 0.25) 100%)',
          }}
        />
      </div>

      {/* Foreground Content Layer (Clean Typography + Single Primary CTA) */}
      <div className="gallery-container relative z-10 flex min-h-[520px] flex-col justify-between py-12 sm:min-h-[620px] sm:py-16 lg:min-h-[700px] lg:py-20 xl:min-h-[760px]">
        <div className="my-auto max-w-2xl py-6 sm:py-10">
          {/* Subtle Tracked Eyebrow (Plain, zero badge chrome) */}
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.24em] text-[#C8D5CE] sm:text-[11px]"
          >
            <KeyRound className="h-3.5 w-3.5 opacity-80" />
            <span>{section.content?.eyebrow || 'The Curated World of Story Art'}</span>
          </motion.p>

          {/* Editorial Italic Display Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 font-serif text-[42px] font-normal italic leading-[1.03] tracking-[-0.02em] text-[#F7F2E7] sm:text-6xl lg:text-[72px] xl:text-[82px]"
          >
            {heroTitle}
          </motion.h1>

          {/* Short Narrative Paragraph */}
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.16 }}
            className="mt-5 max-w-md text-sm leading-relaxed text-[#E2ECE6]/90 sm:text-base"
          >
            {heroSubtitle}
          </motion.p>

          {/* Single Clean Ivory CTA Button */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.24 }}
            className="mt-7"
          >
            <Link
              href={primaryCtaLink}
              className="inline-flex items-center gap-3 rounded-[2px] bg-[#F7F2E7] px-6 py-3.5 text-xs font-semibold tracking-[0.04em] text-[#183D34] shadow-md transition-colors hover:bg-white sm:px-7 sm:py-4 sm:text-[13px]"
            >
              <span>{primaryCtaLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </motion.div>

          {/* Subtle Muted Caption Line */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.32 }}
            className="mt-6 text-[11px] tracking-[0.02em] text-[#C5D1CA]/85"
          >
            Framed artworks · Custom studio · Weekly live auctions
          </motion.p>
        </div>

        {/* Minimalist Bottom Anchor & Live Slide Artwork Attribution */}
        <div className="flex flex-wrap items-end justify-between gap-4 pt-6">
          <a
            href="#featured-collections"
            className="inline-flex items-center gap-2 text-xs font-normal tracking-wide text-[#D5DFDA] transition-colors hover:text-white"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            <span>Follow your curiosity into the gallery</span>
          </a>

          <div className="ml-auto text-right">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide.src}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.45 }}
              >
                <p className="font-serif text-sm italic text-[#F7F2E7] sm:text-base">
                  {currentSlide.title}
                </p>
                <p className="text-[11px] text-[#C8D5CE]/90">{currentSlide.credit}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
