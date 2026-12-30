'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight, Compass, Sparkles } from 'lucide-react';
import type { HomepagePayload } from '@/components/home/HomepageClient';
import { SafeImage } from '@/components/ui/SafeImage';
import { detectDevicePerformanceTier } from '@/lib/devicePerformance';
import { GalleryFallbackShowcase } from './GalleryFallbackShowcase';
import { ProductInfoPanel } from './ProductInfoPanel';
import { buildShowcaseArtworksFromHomepage, resolveGalleryCollections } from './showcaseCatalog';
import type { GallerySceneId } from './types';

gsap.registerPlugin(ScrollTrigger);

const GalleryWorldCanvas = dynamic(
  () => import('./GalleryWorldCanvas').then((mod) => mod.GalleryWorldCanvas),
  { ssr: false }
);

interface ErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

const SCENE_MARKERS: Array<{ id: GallerySceneId; num: string; label: string; targetProgress: number }> = [
  { id: 'living-room', num: '01', label: 'Living Room', targetProgress: 0.02 },
  { id: 'product-showcase', num: '02', label: 'Canvas Wall', targetProgress: 0.255 },
  { id: 'art-gallery', num: '03', label: 'Art Gallery', targetProgress: 0.72 },
  { id: 'final-showcase', num: '04', label: 'Grand Finale', targetProgress: 0.96 },
];

function checkWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function getSceneFromProgress(p: number): GallerySceneId {
  if (p < 0.20) return 'living-room';
  if (p < 0.58) return 'product-showcase';
  if (p < 0.88) return 'art-gallery';
  return 'final-showcase';
}

function getProductSlotFromProgress(p: number): number {
  if (p < 0.335) return 0;
  if (p < 0.465) return 1;
  return 2;
}

function getGallerySpotFromProgress(p: number): number {
  if (p < 0.695) return 0;
  if (p < 0.745) return 1;
  if (p < 0.795) return 2;
  if (p < 0.845) return 3;
  return 4;
}

/**
 * Full-screen continuous GSAP ScrollTrigger controller coordinating all 4 3D gallery scenes:
 * Living Room -> Wall Canvas Showcase -> Left Hallway -> Luxury Art Gallery -> Grand Atrium Finale.
 */
export function ScrollAnimationController({
  homepageData,
}: {
  homepageData?: HomepagePayload | null;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<ScrollTrigger | null>(null);
  const progressRef = useRef(0);

  const [renderMode, setRenderMode] = useState<'pending' | 'webgl' | 'fallback'>('pending');
  const [isMobile, setIsMobile] = useState(false);
  const [lowPower, setLowPower] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);

  const [activeScene, setActiveScene] = useState<GallerySceneId>('living-room');
  const [activeProductIdx, setActiveProductIdx] = useState(0);
  const [activeCollectionIdx, setActiveCollectionIdx] = useState(0);
  const [scene2PanelVisible, setScene2PanelVisible] = useState(false);
  const [scene3BadgeVisible, setScene3BadgeVisible] = useState(false);
  const [scene4Visible, setScene4Visible] = useState(false);

  const artworks = useMemo(
    () => buildShowcaseArtworksFromHomepage(homepageData),
    [homepageData]
  );
  const collectionSpots = useMemo(
    () => resolveGalleryCollections(homepageData),
    [homepageData]
  );

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const perfTier = detectDevicePerformanceTier();
    const mobileViewport = window.innerWidth < 768;

    setIsMobile(mobileViewport);
    setLowPower(perfTier === 'lite');

    if (reducedMotion || !checkWebGLAvailable()) {
      setRenderMode('fallback');
    } else {
      setRenderMode('webgl');
    }

    const onResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (renderMode !== 'webgl' || !wrapperRef.current) return undefined;

    const scrollDistance = isMobile ? 3600 : 4800;
    const proxy = { progress: 0 };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: wrapperRef.current,
          start: 'top top',
          end: `+=${scrollDistance}`,
          pin: true,
          scrub: 0.9,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const p = self.progress;
            progressRef.current = p;

            const nextScene = getSceneFromProgress(p);
            const nextProd = getProductSlotFromProgress(p);
            const nextCol = getGallerySpotFromProgress(p);

            setActiveScene((prev) => (prev === nextScene ? prev : nextScene));
            setActiveProductIdx((prev) => (prev === nextProd ? prev : nextProd));
            setActiveCollectionIdx((prev) => (prev === nextCol ? prev : nextCol));

            const showProdPanel = p >= 0.215 && p <= 0.565;
            const showColBadge = p >= 0.625 && p <= 0.875;
            const showFinale = p >= 0.90;

            setScene2PanelVisible((prev) => (prev === showProdPanel ? prev : showProdPanel));
            setScene3BadgeVisible((prev) => (prev === showColBadge ? prev : showColBadge));
            setScene4Visible((prev) => (prev === showFinale ? prev : showFinale));
          },
        },
      });

      tl.to(proxy, { progress: 1, ease: 'none', duration: 1 });
      triggerRef.current = tl.scrollTrigger || null;
    }, wrapperRef);

    return () => {
      triggerRef.current = null;
      ctx.revert();
    };
  }, [renderMode, isMobile]);

  useEffect(() => {
    if (renderMode !== 'webgl') return;
    const id = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(id);
  }, [renderMode, artworks.length]);

  const scrollToProgress = (targetProgress: number) => {
    const st = triggerRef.current;
    if (!st) return;
    const targetScrollY = st.start + (st.end - st.start) * targetProgress;
    window.scrollTo({ top: targetScrollY, behavior: 'smooth' });
  };

  const scrollToShowcaseSlot = (slotIndex: number) => {
    const slotProgressTargets = [0.255, 0.385, 0.51];
    scrollToProgress(slotProgressTargets[slotIndex] ?? 0.255);
  };

  const scrollToCatalog = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const targetEl = document.getElementById('featured-collections');
    if (!targetEl) return;
    e.preventDefault();
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (renderMode === 'fallback') {
    return (
      <GalleryFallbackShowcase
        artworks={artworks}
        categories={homepageData?.categories || []}
      />
    );
  }

  const activeArtwork = artworks[activeProductIdx] || artworks[0];
  const activeCollection = collectionSpots[activeCollectionIdx] || collectionSpots[0];

  return (
    <CanvasErrorBoundary
      fallback={
        <GalleryFallbackShowcase
          artworks={artworks}
          categories={homepageData?.categories || []}
        />
      }
    >
      <section
        ref={wrapperRef}
        data-testid="storyart-3d-gallery-stage"
        aria-label="Story Art 3D Architectural Showroom & Gallery Experience"
        className="relative h-[100dvh] w-full overflow-hidden bg-[#EFE8DC]"
      >
        {/* Instant First-Paint Poster Backing Until WebGL Canvas Renders */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-0 transition-opacity duration-700 ${
            canvasReady ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <SafeImage
            src="/images/hero-gallery.jpg"
            fallbackSrc="/images/canvas-earth-horizon.jpg"
            alt="Story Art Studio Luxury Living Room Canvas Showroom"
            width={1440}
            height={880}
            decoding="async"
            fetchPriority="high"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#102C25]/55 via-transparent to-[#102C25]/20" />
        </div>

        {/* Continuous 3D WebGL Environment */}
        {renderMode === 'webgl' && (
          <div className="absolute inset-0 z-10 h-full w-full">
            <GalleryWorldCanvas
              artworks={artworks}
              progressRef={progressRef}
              lowPower={lowPower}
              isMobile={isMobile}
              onCanvasReady={() => setCanvasReady(true)}
            />
          </div>
        )}

        {/* Scene 1 Opening Architectural Brand Identity Overlay */}
        <div
          aria-hidden={activeScene !== 'living-room'}
          className={`pointer-events-none absolute inset-0 z-20 flex flex-col justify-between px-4 pb-20 pt-20 transition-all duration-500 sm:px-8 sm:pb-8 sm:pt-24 lg:px-14 ${
            activeScene === 'living-room'
              ? 'translate-y-0 opacity-100'
              : '-translate-y-4 opacity-0'
          }`}
        >
          <div className="max-w-xl rounded-[4px] bg-[#F9F5EC]/78 p-4 shadow-[0_14px_38px_-16px_rgba(16,44,37,0.22)] backdrop-blur-sm sm:p-6">
            <p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#28594B] sm:text-[11px]">
              <Sparkles className="h-3.5 w-3.5" />
              Story Art Studio · 3D Architectural Showroom
            </p>
            <h1 className="mt-2 font-serif text-[30px] font-medium leading-[1.06] tracking-[-0.015em] text-[#183D34] sm:text-5xl lg:text-[54px]">
              Transform Your Walls Into Art
            </h1>
            <p className="mt-2.5 max-w-lg text-xs leading-relaxed text-[#394840] sm:text-[15px]">
              Discover beautiful canvas artwork that brings your living space to life.
            </p>
          </div>

          {/* Bottom Minimal Scroll Cue + Catalog Shortcut */}
          <div className="flex flex-wrap items-center justify-start gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => scrollToProgress(0.255)}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#183D34]/25 bg-[#FBF8F1]/90 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#183D34] shadow-sm backdrop-blur-sm transition-colors hover:bg-white"
            >
              <span>Scroll to Explore</span>
              <ArrowDown className="h-3.5 w-3.5 animate-bounce" />
            </button>

            <a
              href="#featured-collections"
              onClick={scrollToCatalog}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#183D34]/20 bg-[#183D34]/90 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F7F2E7] backdrop-blur-sm transition-colors hover:bg-[#102C25]"
            >
              Browse Catalog
              <ArrowRight className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Scene 2 Subtle Architectural Header Cue */}
        <div
          aria-hidden={activeScene !== 'product-showcase'}
          className={`pointer-events-none absolute left-4 top-20 z-20 transition-all duration-500 sm:left-8 sm:top-24 lg:left-14 ${
            scene2PanelVisible ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
          }`}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D8CEBC]/80 bg-[#FBF8F1]/88 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#183D34] shadow-xs backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#B89B66]" />
            Living Room Wall Preview · Artwork 0{activeProductIdx + 1} / 0{artworks.length}
          </div>
        </div>

        {/* Scene 2 Connected Product Information Panel */}
        <ProductInfoPanel
          artwork={activeArtwork}
          activeIndex={activeProductIdx}
          totalCount={artworks.length}
          visible={scene2PanelVisible}
          onSelectSlot={scrollToShowcaseSlot}
        />

        {/* Scene 3 Luxury Art Gallery Collection Label */}
        {activeCollection && (
        <div
          aria-hidden={!scene3BadgeVisible}
          className={`pointer-events-none absolute inset-x-3 bottom-[144px] z-30 flex justify-center transition-all duration-500 sm:bottom-8 ${
            scene3BadgeVisible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
          }`}
        >
          <div
            className={`flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#D8CEBC]/90 bg-[#FBF8F1]/92 px-4 py-3 shadow-[0_20px_50px_-14px_rgba(16,44,37,0.24)] backdrop-blur-md sm:flex-nowrap sm:gap-5 sm:px-6 sm:py-3.5 ${
              scene3BadgeVisible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#28594B]">
                <Compass className="h-3 w-3 text-[#B89B66]" />
                Curated Wing 0{activeCollectionIdx + 1} / {String(collectionSpots.length).padStart(2, '0')}
              </p>
              <p className="mt-0.5 font-serif text-xl font-medium text-[#183D34] sm:text-2xl">
                {activeCollection.name}
              </p>
              <p className="truncate text-xs text-[#4D5A52]">{activeCollection.subtitle}</p>
            </div>
            <Link
              href={activeCollection.href}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[3px] border border-[#183D34] bg-[#183D34] px-3.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#F7F2E7] transition-colors hover:bg-[#102C25]"
            >
              <span>View Collection</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
        )}

        {/* Scene 4 Grand Exhibition Atrium Finale Overlay */}
        <div
          aria-hidden={!scene4Visible}
          className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-4 pb-16 pt-20 transition-all duration-700 sm:pb-8 sm:pt-24 ${
            scene4Visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
          }`}
        >
          <div
            className={`w-full max-w-xl rounded-[4px] border border-[#D8CEBC]/90 bg-[#FBF8F1]/90 p-6 text-center shadow-[0_28px_70px_-18px_rgba(16,44,37,0.3)] backdrop-blur-md sm:p-10 ${
              scene4Visible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#28594B] sm:text-[11px]">
              Story Art Studio · Exhibition Finale
            </p>
            <h2 className="mt-3 font-serif text-3xl font-medium leading-[1.08] text-[#183D34] sm:text-5xl">
              Art That Defines Your Space
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm text-[#4D5A52] sm:text-base">
              Find the perfect canvas to bring your walls to life.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <a
                href="#featured-collections"
                onClick={scrollToCatalog}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-[3px] border border-[#183D34]/40 bg-white px-6 text-xs font-semibold uppercase tracking-[0.12em] text-[#183D34] transition-colors hover:border-[#183D34] hover:bg-[#F7F2E7]"
              >
                Explore Collection
              </a>
              <Link
                href="/shop"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-[3px] bg-[#183D34] px-6 text-xs font-semibold uppercase tracking-[0.12em] text-[#F7F2E7] transition-colors hover:bg-[#102C25]"
              >
                <span>Shop All Artwork</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Right Architectural Chapter Stepper Rail */}
        <nav
          aria-label="3D gallery scenes"
          className="absolute right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2.5 lg:right-5 xl:flex"
        >
          {SCENE_MARKERS.map((marker) => {
            const isCurrent = activeScene === marker.id;
            return (
              <button
                key={marker.id}
                type="button"
                onClick={() => scrollToProgress(marker.targetProgress)}
                title={`${marker.num} · ${marker.label}`}
                aria-label={`Jump to ${marker.label}`}
                className={`group flex items-center justify-end gap-2 text-right transition-all ${
                  isCurrent ? 'opacity-100' : 'opacity-55 hover:opacity-90'
                }`}
              >
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition-all ${
                    isCurrent
                      ? 'bg-[#183D34] text-[#F7F2E7]'
                      : 'bg-[#FBF8F1]/80 text-[#183D34] opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {marker.label}
                </span>
                <span
                  className={`block rounded-full border transition-all ${
                    isCurrent
                      ? 'h-6 w-2 border-[#B89B66] bg-[#183D34]'
                      : 'h-2.5 w-2 border-[#183D34]/40 bg-[#FBF8F1]/80'
                  }`}
                />
              </button>
            );
          })}
        </nav>
      </section>
    </CanvasErrorBoundary>
  );
}
