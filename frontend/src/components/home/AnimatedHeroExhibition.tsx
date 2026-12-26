'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { detectDevicePerformanceTier, type DevicePerformanceTier } from '@/lib/devicePerformance';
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
    title: 'Story Art Studio — Unframed Canvas Wall Art Collection',
    credit: 'Story Art Studio · Mumbai Atelier',
  },
  {
    src: '/images/canvas-art/wall-art-living-room.jpg',
    title: 'Architectural Living Space Canvas Diptych',
    credit: 'Gallery-wrapped unframed canvas',
  },
  {
    src: '/images/canvas-art/travertine-arches-canvas.jpg',
    title: 'Travertine Arches Impasto Canvas Art',
    credit: 'Linen-textured studio canvas',
  },
  {
    src: '/images/canvas-art/eucalyptus-diptych-canvas.jpg',
    title: 'Quiet Botanical Canvas Diptych',
    credit: 'Story Art canvas for calm interiors',
  },
];

export function ScrollProgressHairline() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const el = barRef.current;
      if (!el) return;
      const scrollMax = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollMax > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollMax)) : 0;
      el.style.transform = `scaleX(${ratio})`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={barRef}
      style={{ transform: 'scaleX(0)' }}
      className="pointer-events-none fixed left-0 right-0 top-0 z-[60] h-[2.5px] origin-left bg-brown will-change-transform print:hidden"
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
  const heroTitle = section.title || 'Canvas art, made to feel at home';
  const heroSubtitle =
    section.subtitle ||
    'Bring your walls to life with expressive, gallery-wrapped canvas prints made for the spaces you love.';
  const primaryCtaLabel =
    !section.content?.primaryCtaLabel || section.content.primaryCtaLabel === 'Shop Now'
      ? 'Shop canvas art'
      : section.content.primaryCtaLabel;
  const primaryCtaLink = section.content?.primaryCtaLink || '/shop';
  const primaryImg = section.content?.heroImage;

  const slides = useMemo(() => {
    if (!primaryImg) return DEFAULT_HERO_SLIDES;
    const normalizedPrimary = resolveImageUrl(primaryImg);
    const withoutDuplicate = DEFAULT_HERO_SLIDES.filter((s) => s.src !== normalizedPrimary);
    return [
      {
        src: normalizedPrimary,
        title: section.content?.heroCaption || 'Atelier Exhibition',
        credit: 'Story Art Curated Gallery',
      },
      ...withoutDuplicate,
    ];
  }, [primaryImg, section.content?.heroCaption]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [perfTier, setPerfTier] = useState<DevicePerformanceTier>('standard');

  useEffect(() => {
    setPerfTier(detectDevicePerformanceTier());
  }, []);

  useEffect(() => {
    if (prefersReducedMotion || slides.length <= 1) return;
    let timer: ReturnType<typeof setInterval> | null = null;

    const startCycle = () => {
      if (timer || document.hidden) return;
      timer = setInterval(() => {
        setActiveIdx((prev) => (prev + 1) % slides.length);
      }, 5200);
    };

    const stopCycle = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) stopCycle();
      else startCycle();
    };

    startCycle();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      stopCycle();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [prefersReducedMotion, slides.length]);

  const currentSlide = slides[activeIdx % slides.length];
  const disableScaleMotion = prefersReducedMotion || perfTier === 'lite';

  return (
    <section className="relative w-full overflow-hidden bg-[#122E26]">
      {/* Full-Bleed Auto-Cycling Artwork Canvas with Smooth Crossfade & Ken Burns Motion */}
      <div
        ref={heroParallaxRef}
        className="pointer-events-none absolute -top-6 bottom-0 left-0 right-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
        <AnimatePresence initial={false} mode="sync">
          <motion.div
            key={currentSlide.src}
            initial={{ opacity: 0, scale: disableScaleMotion ? 1 : 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: disableScaleMotion ? 0.55 : 1.2, ease: 'easeOut' },
              scale: { duration: disableScaleMotion ? 0.01 : 5.8, ease: 'easeOut' },
            }}
            className="absolute inset-0 h-full w-full will-change-transform"
          >
            <SafeImage
              src={resolveImageUrl(currentSlide.src, currentSlide.title)}
              fallbackSrc="/images/hero-gallery.jpg"
              alt={`${currentSlide.title} by Story Art Studio`}
              width={1440}
              height={880}
              loading={activeIdx === 0 ? 'eager' : 'lazy'}
              decoding="async"
              fetchPriority={activeIdx === 0 ? 'high' : 'auto'}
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
            <Sparkles className="h-3.5 w-3.5 opacity-80" />
            <span>{section.content?.eyebrow || 'Story Art Studio · Unframed Canvas Collection'}</span>
          </motion.p>

          {/* Editorial Display Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 font-serif text-[44px] font-medium leading-[1.03] tracking-[-0.015em] text-[#F7F2E7] sm:text-6xl lg:text-[74px] xl:text-[84px]"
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
              aria-label={`${primaryCtaLabel} at Story Art Studio`}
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
            Gallery-wrapped canvas · Artful colour · Ready to hang
          </motion.p>
        </div>

        {/* Minimalist Live Slide Artwork Attribution */}
        <div className="flex flex-wrap items-end justify-end gap-4 pr-14 pt-6 sm:pr-16">
          <div className="text-right">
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
