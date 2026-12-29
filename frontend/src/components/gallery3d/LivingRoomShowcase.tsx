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
import { GalleryOverlayHud } from './GalleryOverlayHud';
import { LivingRoomScene } from './LivingRoomScene';
import { ProductInfoPanel } from './ProductInfoPanel';
import {
  computeGalleryExperienceState,
  computePhase5CameraPose,
  getScrollUnitsForGalleryCollection,
  getScrollUnitsForIndex,
  getTotalExperienceUnits,
} from './scrollProgressMath';
import { preloadArtworkTexture } from './useArtworkTexture';
import type { FeaturedCanvasProduct, GalleryCollectionSection, GallerySceneId } from './types';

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
    const ctx = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!ctx) return false;
    ctx.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * Architectural camera controller managing both:
 * 1) Fixed wide-interior framing across the Living Room product sequence (Phases 1-4)
 * 2) Smooth cinematic archway glide + collection walk inside the Luxury Art Gallery (Phase 5)
 */
function ShowroomCameraRig({
  isMobile,
  reducedMotion,
  scrollStateRef,
  totalLivingProducts,
  totalGalleryCollections,
}: {
  isMobile: boolean;
  reducedMotion: boolean;
  scrollStateRef: React.MutableRefObject<{ u: number; targetU: number }>;
  totalLivingProducts: number;
  totalGalleryCollections: number;
}) {
  const { camera, size } = useThree();
  const pointerRef = useRef({ x: 0, y: 0 });
  const dampedPointerRef = useRef({ x: 0, y: 0 });
  const smoothPosRef = useRef(new THREE.Vector3(0.35, isMobile ? 1.46 : 1.48, isMobile ? 9.25 : 7.42));
  const smoothLookRef = useRef(new THREE.Vector3(0.25, isMobile ? 1.32 : 1.38, 0.35));
  const targetVec = useMemo(() => new THREE.Vector3(), []);
  const lookVec = useMemo(() => new THREE.Vector3(), []);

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
    const dt = Math.min(delta, 0.16);
    if (!isMobile && !reducedMotion) {
      dampedPointerRef.current.x = THREE.MathUtils.damp(dampedPointerRef.current.x, pointerRef.current.x, 4.2, dt);
      dampedPointerRef.current.y = THREE.MathUtils.damp(dampedPointerRef.current.y, pointerRef.current.y, 4.2, dt);
    } else {
      dampedPointerRef.current.x = 0;
      dampedPointerRef.current.y = 0;
    }

    if (scrollStateRef.current) {
      const targetU = scrollStateRef.current.targetU ?? scrollStateRef.current.u;
      const deltaU = Math.abs(targetU - scrollStateRef.current.u);
      if (reducedMotion || deltaU > 1.8) {
        scrollStateRef.current.u = targetU;
      } else {
        scrollStateRef.current.u = THREE.MathUtils.damp(
          scrollStateRef.current.u,
          targetU,
          12,
          dt
        );
      }
    }

    const u = scrollStateRef.current.u;
    const pose = computePhase5CameraPose(
      u,
      totalLivingProducts,
      isMobile,
      reducedMotion,
      totalGalleryCollections
    );

    const swayScale = u > totalLivingProducts ? 0.35 : 1.0;
    targetVec.set(
      pose.position[0] + dampedPointerRef.current.x * 0.065 * swayScale,
      pose.position[1] - dampedPointerRef.current.y * 0.03 * swayScale,
      pose.position[2]
    );
    lookVec.set(pose.target[0], pose.target[1], pose.target[2]);

    const jumpDist = smoothPosRef.current.distanceTo(targetVec);
    if (reducedMotion || u <= totalLivingProducts || jumpDist > 3.2) {
      smoothPosRef.current.copy(targetVec);
      smoothLookRef.current.copy(lookVec);
    } else {
      const damping = 8.5;
      smoothPosRef.current.x = THREE.MathUtils.damp(smoothPosRef.current.x, targetVec.x, damping, dt);
      smoothPosRef.current.y = THREE.MathUtils.damp(smoothPosRef.current.y, targetVec.y, damping, dt);
      smoothPosRef.current.z = THREE.MathUtils.damp(smoothPosRef.current.z, targetVec.z, damping, dt);
      smoothLookRef.current.x = THREE.MathUtils.damp(smoothLookRef.current.x, lookVec.x, damping, dt);
      smoothLookRef.current.y = THREE.MathUtils.damp(smoothLookRef.current.y, lookVec.y, damping, dt);
      smoothLookRef.current.z = THREE.MathUtils.damp(smoothLookRef.current.z, lookVec.z, damping, dt);
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      const aspect = size.width / Math.max(1, size.height);
      const baseDesktopFov = u > totalLivingProducts + 0.5 ? 50 : 46;
      const desiredFov = aspect < 0.7 ? 70 : aspect < 0.95 ? 56 : size.width < 1024 ? 52 : baseDesktopFov;
      if (Math.abs(camera.fov - desiredFov) > 0.2) {
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      }
    }

    camera.position.copy(smoothPosRef.current);
    camera.lookAt(smoothLookRef.current);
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
  visible,
  hasGallery,
  galleryCount,
  onSelectSlot,
  onJumpToGallery,
}: {
  items: FeaturedCanvasProduct[];
  activeIndex: number;
  visible: boolean;
  hasGallery: boolean;
  galleryCount: number;
  onSelectSlot: (idx: number) => void;
  onJumpToGallery: () => void;
}) {
  if (!visible || items.length === 0) return null;

  if (items.length === 1) {
    return (
      <>
        <div
          data-testid="showcase-progress"
          className="pointer-events-none absolute bottom-6 left-4 z-30 hidden md:bottom-[76px] md:block lg:bottom-6 lg:left-10"
        >
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-[#D8CEBC]/90 bg-[#FBF8F1]/92 px-3 py-2 shadow-[0_18px_40px_-14px_rgba(16,44,37,0.18)] backdrop-blur-md lg:gap-3.5 lg:px-4 lg:py-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.03em] text-[#4D5A52] lg:gap-2 lg:text-xs">
              <ArrowDown className="h-3.5 w-3.5 shrink-0 animate-bounce text-[#28594B]" />
              <span className="hidden lg:inline">
                Scroll to explore the {galleryCount}-Room Luxury Showroom
              </span>
              <span className="lg:hidden">{galleryCount} Rooms</span>
            </span>
            {hasGallery && (
              <button
                type="button"
                onClick={onJumpToGallery}
                className="shrink-0 border-l border-[#D8CEBC] pl-2 text-[10px] font-semibold uppercase tracking-[0.11em] text-[#28594B] transition-colors hover:text-[#183D34] lg:pl-3 lg:text-[11px]"
              >
                <span className="hidden lg:inline">Enter Showroom ↗</span>
                <span className="lg:hidden">Showroom ↗</span>
              </button>
            )}
          </div>
        </div>

        <div
          data-testid="showcase-progress-mobile"
          className="pointer-events-none absolute inset-x-3 top-[72px] z-30 flex items-center justify-between md:hidden"
        >
          <span className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#D8CEBC]/90 bg-[#FBF8F1]/92 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#183D34] shadow-sm backdrop-blur-md">
            <span>Living Room Piece</span>
          </span>
          {hasGallery && (
            <button
              type="button"
              onClick={onJumpToGallery}
              className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-[#D8CEBC]/90 bg-[#FBF8F1]/92 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#28594B] backdrop-blur-md"
            >
              <span>{galleryCount} Showroom Rooms</span>
              <ArrowDown className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
      </>
    );
  }

  const formattedCurrent = String(activeIndex + 1).padStart(2, '0');
  const formattedTotal = String(items.length).padStart(2, '0');
  const progressPct = Math.round(((activeIndex + 1) / items.length) * 100);

  return (
    <>
      <div
        data-testid="showcase-progress"
        className="pointer-events-none absolute bottom-6 left-6 z-30 hidden md:bottom-[72px] md:block lg:bottom-6 lg:left-10"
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

            {hasGallery && (
              <button
                type="button"
                onClick={onJumpToGallery}
                className="ml-1 border-l border-[#D8CEBC] pl-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#28594B] transition-colors hover:text-[#183D34]"
              >
                Gallery ↗
              </button>
            )}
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
                  ? 'Keep scrolling to enter the Luxury Art Gallery'
                  : `Artwork ${activeIndex + 1} of ${items.length} · Scroll to continue`}
            </span>
          </div>
        </div>
      </div>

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
  collections?: GalleryCollectionSection[];
  product?: FeaturedCanvasProduct | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

/**
 * Unified Phases 1–5 3D Pinned Experience:
 * - Living room sunlit showroom with GSAP ScrollTrigger one-by-one canvas showcase
 * - Seamless architectural portal transition into the 5-collection Luxury 3D Art Gallery
 * - Grand Gallery finale with curated CTA links
 */
export function LivingRoomShowcase({
  products,
  collections = [],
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

  const livingCount = showcaseItems.length;
  const galleryCount = collections.length;
  const totalExperienceUnits = useMemo(
    () => getTotalExperienceUnits(livingCount, galleryCount),
    [livingCount, galleryCount]
  );

  const [renderMode, setRenderMode] = useState<'pending' | 'webgl' | 'fallback'>('pending');
  const [isMobile, setIsMobile] = useState(false);
  const [lowPower, setLowPower] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [expState, setExpState] = useState<{
    sceneId: GallerySceneId;
    activeLivingIndex: number;
    activeCollectionIndex: number;
    showProductPanel: boolean;
    inGalleryStage: boolean;
  }>({
    sceneId: 'living-room',
    activeLivingIndex: 0,
    activeCollectionIndex: -1,
    showProductPanel: livingCount > 0,
    inGalleryStage: false,
  });

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const scrollStateRef = useRef<{ u: number; targetU: number }>({ u: 0, targetU: 0 });
  const lastStateKeyRef = useRef('');

  const safeLivingIdx =
    livingCount > 0 ? Math.min(expState.activeLivingIndex, livingCount - 1) : 0;
  const activeProduct = livingCount > 0 ? showcaseItems[safeLivingIdx] : null;

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const perfTier = detectDevicePerformanceTier();
    const mobileScreen = window.innerWidth < 768;

    setIsMobile(mobileScreen);
    setLowPower(perfTier === 'lite' || mobileScreen);
    setReducedMotion(prefersReduced);
    setRenderMode(checkWebGLAvailable() ? 'webgl' : 'fallback');

    const onResize = () => {
      const m = window.innerWidth < 768;
      setIsMobile(m);
      setLowPower(detectDevicePerformanceTier() === 'lite' || m);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Preload adjacent Living Room or Showroom Gallery textures cleanly
  useEffect(() => {
    if (expState.sceneId === 'living-room') {
      if (livingCount > 1) {
        const nextItem = showcaseItems[safeLivingIdx + 1];
        if (nextItem) {
          preloadArtworkTexture(
            nextItem.imageUrl || '',
            nextItem.imageUrl ? nextItem.fallbackImageUrl : ''
          );
        }
      }
      const firstBay = collections[0]?.artworks[0];
      if (firstBay) {
        preloadArtworkTexture(firstBay.imageUrl, firstBay.fallbackUrl);
      }
      return;
    }

    if (expState.inGalleryStage && galleryCount > 0) {
      const idx = Math.max(0, expState.activeCollectionIndex);
      for (const offset of [1, 2, -1]) {
        const neighbor = collections[idx + offset]?.artworks[0];
        if (neighbor) {
          preloadArtworkTexture(neighbor.imageUrl, neighbor.fallbackUrl);
        }
      }
    }
  }, [
    safeLivingIdx,
    showcaseItems,
    livingCount,
    expState.sceneId,
    expState.inGalleryStage,
    expState.activeCollectionIndex,
    collections,
    galleryCount,
  ]);

  // Synchronize ScrollTrigger across Living Room -> Portal -> 5 Collections -> Final Section
  useEffect(() => {
    if (typeof window === 'undefined' || renderMode === 'pending') return undefined;
    gsap.registerPlugin(ScrollTrigger);
    gsap.ticker.lagSmoothing(0);

    if (livingCount === 0 || totalExperienceUnits <= 1) {
      scrollStateRef.current.u = 0;
      scrollStateRef.current.targetU = 0;
      setExpState({
        sceneId: 'living-room',
        activeLivingIndex: 0,
        activeCollectionIndex: -1,
        showProductPanel: livingCount > 0,
        inGalleryStage: false,
      });
      return undefined;
    }

    const triggerEl = stageRef.current;
    if (!triggerEl) return undefined;

    const ctx = gsap.context(() => {
      const computeTotalDistance = () => {
        const mobileViewport = window.innerWidth < 768;
        const unitPx = Math.max(
          mobileViewport ? 440 : 580,
          Math.round(window.innerHeight * (mobileViewport ? 0.58 : 0.72))
        );
        return Math.round(unitPx * totalExperienceUnits);
      };

      const syncFromProgress = (progress: number) => {
        const targetU = Math.max(0, Math.min(totalExperienceUnits, progress * totalExperienceUnits));
        scrollStateRef.current.targetU = targetU;
        const next = computeGalleryExperienceState(targetU, livingCount, galleryCount);
        const stateKey = `${next.sceneId}|${next.activeLivingIndex}|${next.activeCollectionIndex}|${next.showProductPanel}|${next.inGalleryStage}`;
        if (stateKey !== lastStateKeyRef.current) {
          lastStateKeyRef.current = stateKey;
          setExpState(next);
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
          const targetU = Math.max(
            0,
            Math.min(totalExperienceUnits, self.progress * totalExperienceUnits)
          );
          scrollStateRef.current.u = targetU;
          syncFromProgress(self.progress);
        },
      });
    }, wrapperRef);

    ScrollTrigger.refresh();

    return () => {
      ctx.revert();
      gsap.ticker.lagSmoothing(500, 33);
    };
  }, [livingCount, galleryCount, totalExperienceUnits, isMobile, reducedMotion, renderMode]);

  const scrollToUnits = useCallback(
    (targetUnits: number) => {
      if (totalExperienceUnits <= 0 || typeof window === 'undefined') return;
      const st = ScrollTrigger.getById('living-room-showcase-scroll');
      if (!st) return;
      const clampedU = Math.max(0, Math.min(totalExperienceUnits, targetUnits));
      const progress = clampedU / totalExperienceUnits;
      const targetY = Math.round(st.start + (st.end - st.start) * progress);
      window.scrollTo({
        top: targetY,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [totalExperienceUnits, reducedMotion]
  );

  const handleSelectSlot = useCallback(
    (targetIdx: number) => {
      scrollToUnits(getScrollUnitsForIndex(targetIdx, livingCount));
    },
    [scrollToUnits, livingCount]
  );

  const handleSelectCollection = useCallback(
    (colIdx: number) => {
      scrollToUnits(getScrollUnitsForGalleryCollection(colIdx, livingCount, galleryCount));
    },
    [scrollToUnits, livingCount, galleryCount]
  );

  return (
    <div ref={wrapperRef} data-testid="showcase-scroll-track" className="relative w-full">
      <section
        ref={stageRef}
        data-testid="storyart-3d-living-room"
        data-scene-id={expState.sceneId}
        data-active-index={safeLivingIdx}
        data-active-collection={expState.activeCollectionIndex}
        data-total-artworks={livingCount}
        data-total-units={totalExperienceUnits}
        aria-label="Story Art Studio 3D Showroom and Gallery"
        className="relative h-[100dvh] w-full overflow-hidden bg-[#EFE8DC]"
      >
        {renderMode === 'fallback' ? (
          <LivingRoomFallbackContent
            product={activeProduct}
            loading={loading}
            error={error}
            onRetry={onRetry}
            activeIndex={safeLivingIdx}
            totalCount={livingCount}
          />
        ) : (
          <LivingRoomErrorBoundary
            fallback={
              <LivingRoomFallbackContent
                product={activeProduct}
                loading={loading}
                error={error}
                onRetry={onRetry}
                activeIndex={safeLivingIdx}
                totalCount={livingCount}
              />
            }
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-[#ECE4D6] via-[#F2ECE1] to-[#E5DBCA] transition-opacity duration-500 ${
                canvasReady ? 'opacity-0' : 'opacity-100'
              }`}
            />

            {renderMode === 'webgl' && (
              <div className="absolute inset-0 z-10 h-full w-full">
                <Canvas
                  shadows={!lowPower}
                  dpr={lowPower ? [1, 1.15] : isMobile ? [1, 1.35] : [1, 1.75]}
                  camera={{
                    position: [0.35, isMobile ? 1.46 : 1.48, isMobile ? 9.25 : 7.42],
                    fov: isMobile ? 70 : 46,
                    near: 0.1,
                    far: 70,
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
                  <fog attach="fog" args={['#EFE8DC', 34, 68]} />

                  <ambientLight intensity={0.62} color="#FFFBF4" />
                  <hemisphereLight args={['#FFFDF8', '#A9967D', 0.84]} />

                  <ShowroomCameraRig
                    isMobile={isMobile}
                    reducedMotion={reducedMotion}
                    scrollStateRef={scrollStateRef}
                    totalLivingProducts={livingCount}
                    totalGalleryCollections={galleryCount}
                  />
                  <LivingRoomScene
                    product={activeProduct}
                    collections={collections}
                    scrollStateRef={scrollStateRef}
                    totalProducts={livingCount}
                    activeCollectionIndex={expState.activeCollectionIndex}
                    inGalleryStage={expState.inGalleryStage}
                    lowPower={lowPower}
                    reducedMotion={reducedMotion}
                    showPhase2Canvas
                  />
                </Canvas>
              </div>
            )}

            <ProductInfoPanel
              product={activeProduct}
              loading={loading}
              error={error}
              onRetry={onRetry}
              activeIndex={safeLivingIdx}
              totalCount={livingCount}
              visible={expState.showProductPanel}
            />
          </LivingRoomErrorBoundary>
        )}

        <ShowcaseProgressHud
          items={showcaseItems}
          activeIndex={safeLivingIdx}
          visible={expState.sceneId === 'living-room'}
          hasGallery={galleryCount > 0}
          galleryCount={galleryCount}
          onSelectSlot={handleSelectSlot}
          onJumpToGallery={() => handleSelectCollection(0)}
        />

        <GalleryOverlayHud
          sceneId={expState.sceneId}
          collections={collections}
          activeCollectionIndex={expState.activeCollectionIndex}
          onSelectCollection={handleSelectCollection}
          onBackToLivingRoom={() => handleSelectSlot(0)}
        />
      </section>
    </div>
  );
}
