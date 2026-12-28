'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight } from 'lucide-react';
import * as THREE from 'three';
import { SafeImage } from '@/components/ui/SafeImage';
import { detectDevicePerformanceTier } from '@/lib/devicePerformance';
import { LivingRoomScene } from './LivingRoomScene';
import { ProductInfoPanel } from './ProductInfoPanel';
import {
  computeActiveIndexFromScrollUnits,
  getScrollUnitsForIndex,
} from './scrollProgressMath';
import { preloadArtworkTexture } from './useArtworkTexture';
import type { FeaturedCanvasProduct } from './types';

interface ErrorBoundaryState {
  hasError: boolean;
}

class LivingRoomErrorBoundary extends React.Component<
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

function checkWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Wide interior photography camera facing the central living room wall.
 * Preserves Phase 1/2/3 composition across all artworks with gentle breathing poise on scroll.
 */
function WideInteriorCamera({
  isMobile,
  reducedMotion,
  scrollStateRef,
  totalProducts,
}: {
  isMobile: boolean;
  reducedMotion: boolean;
  scrollStateRef: React.MutableRefObject<{ u: number }>;
  totalProducts: number;
}) {
  const { camera, size } = useThree();
  const pointerRef = useRef({ x: 0, y: 0 });
  const dampedRef = useRef({ x: 0, y: 0 });

  const isPortrait = isMobile;
  const basePos = useMemo(
    () => new THREE.Vector3(0.42, isPortrait ? 1.44 : 1.48, isPortrait ? 8.85 : 7.32),
    [isPortrait]
  );
  const baseTarget = useMemo(
    () => new THREE.Vector3(0.45, isPortrait ? 1.26 : 1.34, 0.35),
    [isPortrait]
  );
  const scratchPos = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (isMobile || reducedMotion || typeof window === 'undefined') return undefined;
    const onMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerRef.current.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [isMobile, reducedMotion]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    if (!isMobile && !reducedMotion) {
      dampedRef.current.x = THREE.MathUtils.damp(dampedRef.current.x, pointerRef.current.x, 4.2, dt);
      dampedRef.current.y = THREE.MathUtils.damp(dampedRef.current.y, pointerRef.current.y, 4.2, dt);
    } else {
      dampedRef.current.x = 0;
      dampedRef.current.y = 0;
    }

    const u = totalProducts > 1 ? scrollStateRef.current.u : 0;
    const scrollSwayX = !reducedMotion && totalProducts > 1 ? Math.sin(u * 1.1) * 0.095 : 0;
    const scrollBreatheZ = !reducedMotion && totalProducts > 1 ? Math.sin(u * Math.PI) * -0.12 : 0;

    scratchPos.copy(basePos);
    scratchPos.x += dampedRef.current.x * 0.065 + scrollSwayX;
    scratchPos.y -= dampedRef.current.y * 0.03;
    scratchPos.z += scrollBreatheZ;

    if (camera instanceof THREE.PerspectiveCamera) {
      const aspect = size.width / Math.max(1, size.height);
      const desiredFov = aspect < 0.7 ? 70 : size.width < 1024 ? 54 : 46;
      if (Math.abs(camera.fov - desiredFov) > 0.2) {
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      }
    }

    camera.position.copy(scratchPos);
    camera.lookAt(baseTarget);
  });

  return null;
}

function LivingRoomFallbackContent({
  product,
  loading,
  error,
  onRetry,
  activeIndex,
  totalCount,
}: {
  product: FeaturedCanvasProduct | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  activeIndex: number;
  totalCount: number;
}) {
  return (
    <div
      data-testid="living-room-fallback"
      className="relative h-full w-full overflow-hidden bg-[#EFE8DC]"
    >
      <SafeImage
        src="/images/hero-gallery.jpg"
        fallbackSrc="/images/canvas-earth-horizon.jpg"
        alt="Story Art Studio sunlit cream living room showroom"
        width={1440}
        height={880}
        className="h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#102C25]/45 via-transparent to-transparent" />
      {product?.imageUrl && (
        <div className="pointer-events-none absolute left-1/2 top-[29%] z-10 w-[min(36vw,250px)] -translate-x-1/2 -translate-y-1/2 shadow-[0_26px_45px_-14px_rgba(16,44,37,0.52)] md:left-[42%]">
          <SafeImage
            src={product.imageUrl}
            fallbackSrc={product.fallbackImageUrl}
            alt={product.title}
            width={520}
            height={520}
            className="w-full rounded-[2px] object-cover"
          />
        </div>
      )}
      <ProductInfoPanel
        product={product}
        loading={loading}
        error={error}
        onRetry={onRetry}
        activeIndex={activeIndex}
        totalCount={totalCount}
      />
      <div className="absolute bottom-6 right-6 z-20 hidden md:block">
        <Link
          href="/shop"
          className="inline-flex h-10 items-center gap-2 rounded-[3px] bg-[#183D34] px-4 text-xs font-semibold uppercase tracking-[0.1em] text-[#F7F2E7] hover:bg-[#102C25]"
        >
          <span>Explore Shop</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

function ShowcaseProgressHud({
  items,
  activeIndex,
  onSelectSlot,
}: {
  items: FeaturedCanvasProduct[];
  activeIndex: number;
  onSelectSlot: (idx: number) => void;
}) {
  if (items.length <= 1) return null;

  const formattedCurrent = String(activeIndex + 1).padStart(2, '0');
  const formattedTotal = String(items.length).padStart(2, '0');
  const progressPct = Math.round(((activeIndex + 1) / items.length) * 100);

  return (
    <>
      {/* Desktop Bottom-Left Living Room Scroll Progress HUD */}
      <div
        data-testid="showcase-progress"
        className="pointer-events-none absolute bottom-6 left-6 z-30 hidden md:block lg:left-10"
      >
        <div className="pointer-events-auto rounded-[4px] border border-[#D8CEBC]/90 bg-[#FBF8F1]/90 px-4 py-3 shadow-[0_18px_40px_-14px_rgba(16,44,37,0.18)] backdrop-blur-md">
          <div className="flex items-center gap-3.5">
            <span
              data-testid="showcase-counter"
              className="font-serif text-base font-semibold tracking-wider text-[#183D34] tabular-nums"
            >
              {formattedCurrent} / {formattedTotal}
            </span>

            <div className="flex items-center gap-1.5" role="tablist" aria-label="Featured canvas artworks">
              {items.map((item, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`showcase-dot-${idx}`}
                    aria-label={`View artwork ${idx + 1}: ${item.title}`}
                    onClick={() => onSelectSlot(idx)}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      active
                        ? 'w-7 bg-[#183D34]'
                        : 'w-2 bg-[#183D34]/25 hover:bg-[#183D34]/55'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="mt-2 h-[2px] w-full overflow-hidden rounded-full bg-[#DFD6C5]">
            <div
              className="h-full bg-[#28594B] transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium tracking-[0.04em] text-[#4D5A52]">
            <ArrowDown
              className={`h-3 w-3 text-[#28594B] ${activeIndex === 0 ? 'animate-bounce' : ''}`}
            />
            <span>
              {activeIndex === 0
                ? 'Scroll to view next canvas on this wall'
                : activeIndex === items.length - 1
                  ? 'Final featured artwork · Scroll up to revisit'
                  : `Artwork ${activeIndex + 1} of ${items.length} · Scroll to continue`}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile Top Compact Showcase Counter Pill Below Fixed Header */}
      <div
        data-testid="showcase-progress-mobile"
        className="pointer-events-none absolute inset-x-3 top-[72px] z-30 flex items-center justify-between md:hidden"
      >
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#D8CEBC]/90 bg-[#FBF8F1]/90 px-3 py-1.5 shadow-sm backdrop-blur-md">
          <span className="font-serif text-xs font-semibold text-[#183D34] tabular-nums">
            {formattedCurrent}/{formattedTotal}
          </span>
          <div className="flex items-center gap-1">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Jump to ${item.title}`}
                onClick={() => onSelectSlot(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === activeIndex ? 'w-4 bg-[#183D34]' : 'w-1.5 bg-[#183D34]/25'
                }`}
              />
            ))}
          </div>
        </div>
        {activeIndex === 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#D8CEBC]/90 bg-[#FBF8F1]/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#28594B] backdrop-blur-md">
            <span>Scroll</span>
            <ArrowDown className="h-2.5 w-2.5" />
          </span>
        )}
      </div>
    </>
  );
}

interface LivingRoomShowcaseProps {
  products?: FeaturedCanvasProduct[];
  product?: FeaturedCanvasProduct | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

/**
 * Phase 1 + 2 + 3 + 4 Full-Screen Pinned 3D Living Room Showcase with GSAP ScrollTrigger
 * sequential one-artwork-per-scroll progression, texture preloading, and synced ProductInfoPanel.
 */
export function LivingRoomShowcase({
  products,
  product = null,
  loading,
  error,
  onRetry,
}: LivingRoomShowcaseProps) {
  const showcaseItems = useMemo(() => {
    if (products && products.length > 0) return products;
    if (product) return [product];
    return [];
  }, [products, product]);

  const totalCount = showcaseItems.length;
  const [renderMode, setRenderMode] = useState<'pending' | 'webgl' | 'fallback'>('pending');
  const [isMobile, setIsMobile] = useState(false);
  const [lowPower, setLowPower] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const scrollStateRef = useRef<{ u: number; targetU: number }>({ u: 0, targetU: 0 });
  const activeIndexRef = useRef(0);

  const safeActiveIndex = totalCount > 0 ? Math.min(activeIndex, totalCount - 1) : 0;
  const activeProduct = totalCount > 0 ? showcaseItems[safeActiveIndex] : null;

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const perfTier = detectDevicePerformanceTier();

    setIsMobile(window.innerWidth < 768);
    setLowPower(perfTier === 'lite');
    setReducedMotion(prefersReduced);
    setRenderMode(checkWebGLAvailable() ? 'webgl' : 'fallback');

    const onResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Preload next & previous artwork textures gently within our bounded GPU LRU cache
  useEffect(() => {
    if (totalCount <= 1) return;
    const nextItem = showcaseItems[safeActiveIndex + 1];
    if (nextItem) {
      preloadArtworkTexture(
        nextItem.imageUrl || '',
        nextItem.imageUrl ? nextItem.fallbackImageUrl : ''
      );
    }
    const prevItem = showcaseItems[safeActiveIndex - 1];
    if (prevItem) {
      preloadArtworkTexture(
        prevItem.imageUrl || '',
        prevItem.imageUrl ? prevItem.fallbackImageUrl : ''
      );
    }
  }, [safeActiveIndex, showcaseItems, totalCount]);

  // Set up GSAP ScrollTrigger pinned 3D living-room showcase progression
  useEffect(() => {
    if (typeof window === 'undefined' || renderMode === 'pending') return undefined;
    gsap.registerPlugin(ScrollTrigger);
    gsap.ticker.lagSmoothing(0);

    if (totalCount <= 1) {
      scrollStateRef.current.u = 0;
      scrollStateRef.current.targetU = 0;
      activeIndexRef.current = 0;
      setActiveIndex(0);
      return undefined;
    }

    const triggerEl = stageRef.current;
    if (!triggerEl) return undefined;

    const ctx = gsap.context(() => {
      const computeTotalDistance = () => {
        const mobileViewport = window.innerWidth < 768;
        const stepPx = Math.max(
          mobileViewport ? 540 : 720,
          Math.round(window.innerHeight * (mobileViewport ? 0.72 : 0.92))
        );
        return stepPx * totalCount;
      };

      const syncFromProgress = (progress: number) => {
        const targetU = Math.max(0, Math.min(totalCount, progress * totalCount));
        scrollStateRef.current.targetU = targetU;
        const nextIdx = computeActiveIndexFromScrollUnits(targetU, totalCount);
        if (nextIdx !== activeIndexRef.current) {
          activeIndexRef.current = nextIdx;
          setActiveIndex(nextIdx);
        }
      };

      ScrollTrigger.create({
        id: 'living-room-showcase-scroll',
        trigger: triggerEl,
        pin: true,
        pinSpacing: true,
        anticipatePin: 1,
        start: 'top top',
        end: () => `+=${computeTotalDistance()}`,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          syncFromProgress(self.progress);
        },
        onRefresh: (self) => {
          const targetU = Math.max(0, Math.min(totalCount, self.progress * totalCount));
          scrollStateRef.current.u = targetU;
          syncFromProgress(self.progress);
        },
      });
    }, wrapperRef);

    ScrollTrigger.refresh();

    return () => {
      ctx.revert();
    };
  }, [totalCount, isMobile, reducedMotion, renderMode]);

  const handleSelectSlot = useCallback(
    (targetIdx: number) => {
      if (totalCount <= 1 || typeof window === 'undefined') return;
      const st = ScrollTrigger.getById('living-room-showcase-scroll');
      if (!st) return;
      const targetU = getScrollUnitsForIndex(targetIdx, totalCount);
      const progress = Math.max(0, Math.min(1, targetU / totalCount));
      const targetY = Math.round(st.start + (st.end - st.start) * progress);
      window.scrollTo({
        top: targetY,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [totalCount, reducedMotion]
  );

  return (
    <div ref={wrapperRef} data-testid="showcase-scroll-track" className="relative w-full">
      <section
        ref={stageRef}
        data-testid="storyart-3d-living-room"
        data-active-index={safeActiveIndex}
        data-total-artworks={totalCount}
        aria-label="Story Art Studio 3D Living Room Showcase"
        className="relative h-[100dvh] w-full overflow-hidden bg-[#EFE8DC]"
      >
        {renderMode === 'fallback' ? (
          <LivingRoomFallbackContent
            product={activeProduct}
            loading={loading}
            error={error}
            onRetry={onRetry}
            activeIndex={safeActiveIndex}
            totalCount={totalCount}
          />
        ) : (
          <LivingRoomErrorBoundary
            fallback={
              <LivingRoomFallbackContent
                product={activeProduct}
                loading={loading}
                error={error}
                onRetry={onRetry}
                activeIndex={safeActiveIndex}
                totalCount={totalCount}
              />
            }
          >
            {/* Warm Neutral Backdrop Until First WebGL Frame Commits */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-[#ECE4D6] via-[#F2ECE1] to-[#E5DBCA] transition-opacity duration-500 ${
                canvasReady ? 'opacity-0' : 'opacity-100'
              }`}
            />

            {renderMode === 'webgl' && (
              <div className="absolute inset-0 z-10 h-full w-full">
                <Canvas
                  shadows={lowPower ? false : 'soft'}
                  dpr={lowPower ? [1, 1.15] : isMobile ? [1, 1.35] : [1, 1.75]}
                  camera={{
                    position: [0.42, isMobile ? 1.44 : 1.48, isMobile ? 8.85 : 7.32],
                    fov: isMobile ? 70 : 46,
                    near: 0.1,
                    far: 45,
                  }}
                  gl={{
                    antialias: !lowPower,
                    powerPreference: 'high-performance',
                    toneMapping: THREE.ACESFilmicToneMapping,
                    toneMappingExposure: 1.0,
                  }}
                  onCreated={() => {
                    setCanvasReady(true);
                  }}
                  className="h-full w-full"
                >
                  <color attach="background" args={['#EFE8DC']} />
                  <fog attach="fog" args={['#EFE8DC', 16, 36]} />

                  {/* Warm Ambient Interior Light + Sky/Floor Bounce */}
                  <ambientLight intensity={0.62} color="#FFFBF4" />
                  <hemisphereLight args={['#FFFDF8', '#A9967D', 0.84]} />

                  <WideInteriorCamera
                    isMobile={isMobile}
                    reducedMotion={reducedMotion}
                    scrollStateRef={scrollStateRef}
                    totalProducts={totalCount}
                  />
                  <LivingRoomScene
                    product={activeProduct}
                    scrollStateRef={scrollStateRef}
                    totalProducts={totalCount}
                    lowPower={lowPower}
                    reducedMotion={reducedMotion}
                    showPhase2Canvas
                  />
                </Canvas>
              </div>
            )}

            {/* Synchronized Real-Database Product Information Panel */}
            <ProductInfoPanel
              product={activeProduct}
              loading={loading}
              error={error}
              onRetry={onRetry}
              activeIndex={safeActiveIndex}
              totalCount={totalCount}
            />
          </LivingRoomErrorBoundary>
        )}

        {/* Scroll Progress Counter & Navigation Pips */}
        <ShowcaseProgressHud
          items={showcaseItems}
          activeIndex={safeActiveIndex}
          onSelectSlot={handleSelectSlot}
        />
      </section>
    </div>
  );
}
