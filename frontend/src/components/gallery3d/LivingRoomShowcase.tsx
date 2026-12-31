'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight } from 'lucide-react';
import * as THREE from 'three';
import { SafeImage } from '@/components/ui/SafeImage';
import { detectDevicePerformanceTier } from '@/lib/devicePerformance';
import { GalleryOverlayHud } from './GalleryOverlayHud';
import { LivingRoomScene } from './LivingRoomScene';
import { ProductInfoPanel } from './ProductInfoPanel';
import {
  computeGalleryExperienceState,
  computePhase5CameraPose,
  GALLERY_TRANSITION_UNITS,
  getScrollUnitsForGalleryCollection,
  getScrollUnitsForGalleryOverview,
  getScrollUnitsForIndex,
  getTotalExperienceUnits,
} from './scrollProgressMath';
import { preloadArtworkTexture } from './useArtworkTexture';
import type { HomepageSection } from '@/types';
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
      if (reducedMotion || deltaU > 4.5) {
        scrollStateRef.current.u = targetU;
      } else {
        scrollStateRef.current.u = THREE.MathUtils.damp(
          scrollStateRef.current.u,
          targetU,
          9.5,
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
      const galleryEndU = totalLivingProducts + GALLERY_TRANSITION_UNITS + totalGalleryCollections - 0.15;
      const inGalleryFov = u > totalLivingProducts + 0.5 && u < galleryEndU;
      const baseDesktopFov = inGalleryFov ? 52 : 46;
      const desiredFov = aspect < 0.7 ? 70 : aspect < 0.95 ? 56 : size.width < 1024 ? 54 : baseDesktopFov;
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
      {product?.imageUrl ? (
        <>
          <SafeImage
            src={product.imageUrl}
            fallbackSrc={product.fallbackImageUrl}
            alt={product.title}
            width={1440}
            height={880}
            className="h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#102C25]/45 via-transparent to-transparent" />
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-b from-[#ECE4D6] via-[#F2ECE1] to-[#E5DBCA]" />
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

interface LivingRoomShowcaseProps {
  products?: FeaturedCanvasProduct[];
  collections?: GalleryCollectionSection[];
  product?: FeaturedCanvasProduct | null;
  brandName?: string;
  sections?: HomepageSection[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onMounted?: () => void;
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
  brandName,
  sections = [],
  loading,
  error,
  onRetry,
  onMounted,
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
  const [galleryWarmed, setGalleryWarmed] = useState(false);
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
    onMounted?.();
  }, [onMounted]);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const perfTier = detectDevicePerformanceTier();
    const mobileScreen = window.innerWidth < 768;

    setIsMobile(mobileScreen);
    setLowPower(perfTier === 'lite' || mobileScreen);
    setReducedMotion(prefersReduced);
    setRenderMode(checkWebGLAvailable() ? 'webgl' : 'fallback');

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      const m = window.innerWidth < 768;
      setIsMobile(m);
      setLowPower(detectDevicePerformanceTier() === 'lite' || m);
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (typeof ScrollTrigger !== 'undefined' && ScrollTrigger.getById('living-room-showcase-scroll')) {
          ScrollTrigger.refresh();
        }
      }, 220);
    };
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
    return () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // Preload adjacent Living Room or Showroom Gallery textures only after first paint settles or scroll starts
  useEffect(() => {
    if (!canvasReady || lowPower || expState.inGalleryStage || galleryWarmed) {
      return undefined;
    }
    let timerId: number | null = null;
    const warmFirstBay = () => {
      const bay0Art = collections[0]?.artworks[0];
      if (bay0Art) {
        preloadArtworkTexture(bay0Art.imageUrl, bay0Art.fallbackUrl);
      }
      setGalleryWarmed(true);
    };

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const idleId = w.requestIdleCallback(warmFirstBay, { timeout: 2400 });
      return () => w.cancelIdleCallback?.(idleId);
    }
    timerId = window.setTimeout(warmFirstBay, 1800);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [canvasReady, lowPower, expState.inGalleryStage, galleryWarmed, collections]);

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
      return;
    }

    if (expState.inGalleryStage && galleryCount > 0) {
      const idx = Math.max(0, expState.activeCollectionIndex);
      for (const offset of [0, 1, 2, -1]) {
        const neighbor = collections[idx + offset]?.artworks[0];
        if (neighbor) {
          preloadArtworkTexture(neighbor.imageUrl, neighbor.fallbackUrl, neighbor.cropRect);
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

  // Hide top navbar cleanly while exploring inside the Gallery; coordinate mobile bottom dock clearance for WhatsApp
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const insideGalleryOnly =
      expState.sceneId === 'transition' || expState.sceneId === 'art-gallery';
    if (insideGalleryOnly) {
      document.documentElement.dataset.galleryImmersive = 'true';
    } else {
      delete document.documentElement.dataset.galleryImmersive;
    }

    if (expState.sceneId === 'final-showcase') {
      document.documentElement.dataset.mobileShowroomDock = 'finale';
    } else if (expState.showProductPanel) {
      document.documentElement.dataset.mobileShowroomDock = 'product';
    } else {
      delete document.documentElement.dataset.mobileShowroomDock;
    }

    return () => {
      delete document.documentElement.dataset.galleryImmersive;
      delete document.documentElement.dataset.mobileShowroomDock;
    };
  }, [expState.sceneId, expState.showProductPanel]);

  // Synchronize ScrollTrigger across Living Room -> Portal -> Gallery -> Final Hall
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

    const syncFromProgress = (progress: number) => {
      const targetU = Math.max(0, Math.min(totalExperienceUnits, progress * totalExperienceUnits));
      scrollStateRef.current.targetU = targetU;
      const next = computeGalleryExperienceState(targetU, livingCount, galleryCount);
      if (typeof document !== 'undefined') {
        const insideGalleryOnly = next.sceneId === 'transition' || next.sceneId === 'art-gallery';
        if (insideGalleryOnly) {
          document.documentElement.dataset.galleryImmersive = 'true';
        } else {
          delete document.documentElement.dataset.galleryImmersive;
        }
      }
      const stateKey = `${next.sceneId}|${next.activeLivingIndex}|${next.activeCollectionIndex}|${next.showProductPanel}|${next.inGalleryStage}`;
      if (stateKey !== lastStateKeyRef.current) {
        lastStateKeyRef.current = stateKey;
        setExpState(next);
      }
    };

    const ctx = gsap.context(() => {
      const computeTotalDistance = () => {
        const mobileViewport = window.innerWidth < 768;
        const unitPx = Math.max(
          mobileViewport ? 440 : 760,
          Math.round(window.innerHeight * (mobileViewport ? 0.56 : 0.88))
        );
        return Math.round(unitPx * totalExperienceUnits);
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

    // Keep state & 3D progress synchronized synchronously on any native or mobile scroll jump
    const onNativeScroll = () => {
      const st = ScrollTrigger.getById('living-room-showcase-scroll');
      if (!st || st.end <= st.start) return;
      const clamped = Math.max(st.start, Math.min(st.end, window.scrollY));
      syncFromProgress((clamped - st.start) / (st.end - st.start));
    };
    window.addEventListener('scroll', onNativeScroll, { passive: true });

    // Deterministic 1-scroll = 1-artwork desktop wheel controller preventing 2-image skips & frame lag
    const stepUnits: number[] = [];
    for (let i = 0; i < livingCount; i += 1) {
      stepUnits.push(getScrollUnitsForIndex(i, livingCount));
    }
    if (galleryCount > 0) {
      stepUnits.push(getScrollUnitsForGalleryOverview(livingCount, galleryCount));
    }
    for (let k = 0; k < galleryCount; k += 1) {
      stepUnits.push(getScrollUnitsForGalleryCollection(k, livingCount, galleryCount));
    }
    stepUnits.push(totalExperienceUnits - 0.25);

    const wheelState = {
      stationIdx: -1,
      lockedUntil: 0,
      lastStepTime: 0,
      lastEventTime: 0,
      accDelta: 0,
      lastDir: 0,
    };

    const resolveStationFromScroll = (st: ScrollTrigger) => {
      const span = Math.max(1, st.end - st.start);
      const progress = Math.max(0, Math.min(1, (window.scrollY - st.start) / span));
      const curU = progress * totalExperienceUnits;
      let nearestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < stepUnits.length; i += 1) {
        const d = Math.abs(stepUnits[i] - curU);
        if (d < bestDist) {
          bestDist = d;
          nearestIdx = i;
        }
      }
      return nearestIdx;
    };

    const onWheel = (e: WheelEvent) => {
      if (
        window.innerWidth < 768 ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        e.ctrlKey ||
        stepUnits.length <= 1
      ) {
        return;
      }
      const st = ScrollTrigger.getById('living-room-showcase-scroll');
      if (!st) return;

      const sy = window.scrollY;
      // Allow free scrolling inside the footer below the showcase
      if (sy > st.end + 12) return;
      if (sy >= st.end - 18 && e.deltaY > 0) return;

      const now = e.timeStamp > 0 ? e.timeStamp : performance.now();
      const dtSinceEvent = now - wheelState.lastEventTime;
      wheelState.lastEventTime = now;

      const expectedY =
        wheelState.stationIdx >= 0 && wheelState.stationIdx < stepUnits.length
          ? Math.round(st.start + (st.end - st.start) * (stepUnits[wheelState.stationIdx] / totalExperienceUnits))
          : -1;
      const currentIdx =
        expectedY >= 0 && Math.abs(sy - expectedY) <= 40
          ? wheelState.stationIdx
          : resolveStationFromScroll(st);

      const dir = e.deltaY > 0 ? 1 : -1;
      // Release to native scroll cleanly if at top scrolling up or at final CTA scrolling down
      if (currentIdx === 0 && dir < 0 && sy <= st.start + 4) return;
      if (currentIdx === stepUnits.length - 1 && dir > 0) return;

      e.preventDefault();

      if (wheelState.lastDir !== dir) {
        wheelState.accDelta = 0;
        wheelState.lastDir = dir;
        if (now - wheelState.lastStepTime >= 240) {
          wheelState.lockedUntil = 0;
        }
      } else if (now < wheelState.lockedUntil) {
        // Shield continuous trackpad momentum & double-scroll bursts belonging to one gesture
        if (dtSinceEvent < 190) {
          wheelState.lockedUntil = Math.min(
            wheelState.lastStepTime + 1150,
            Math.max(wheelState.lockedUntil, now + 220)
          );
        }
        return;
      }

      wheelState.accDelta += e.deltaY;
      if (Math.abs(wheelState.accDelta) < 18) {
        return;
      }

      wheelState.accDelta = 0;
      wheelState.lastStepTime = now;
      wheelState.lockedUntil = now + 780;

      const nextIdx = Math.max(0, Math.min(stepUnits.length - 1, currentIdx + dir));
      wheelState.stationIdx = nextIdx;
      const targetU = stepUnits[nextIdx];
      const targetProgress = targetU / totalExperienceUnits;
      const targetY = Math.round(st.start + (st.end - st.start) * targetProgress);

      window.scrollTo({ top: targetY, behavior: 'instant' });
      syncFromProgress(targetProgress);
      ScrollTrigger.update();
    };

    window.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('wheel', onWheel);
      ctx.revert();
      gsap.ticker.lagSmoothing(500, 33);
    };
  }, [livingCount, galleryCount, totalExperienceUnits, renderMode]);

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

  const stationUnitsList = useMemo(() => {
    const stations: number[] = [];
    for (let i = 0; i < livingCount; i += 1) {
      stations.push(getScrollUnitsForIndex(i, livingCount));
    }
    if (galleryCount > 0) {
      stations.push(getScrollUnitsForGalleryOverview(livingCount, galleryCount));
      for (let k = 0; k < galleryCount; k += 1) {
        stations.push(getScrollUnitsForGalleryCollection(k, livingCount, galleryCount));
      }
      stations.push(Math.max(0, totalExperienceUnits - 0.25));
    }
    return stations;
  }, [livingCount, galleryCount, totalExperienceUnits]);

  const stepStation = useCallback(
    (dir: -1 | 1) => {
      if (stationUnitsList.length <= 1) return;
      const curU = scrollStateRef.current.u;
      let nearestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < stationUnitsList.length; i += 1) {
        const d = Math.abs(stationUnitsList[i] - curU);
        if (d < bestDist) {
          bestDist = d;
          nearestIdx = i;
        }
      }
      const nextIdx = Math.max(0, Math.min(stationUnitsList.length - 1, nearestIdx + dir));
      scrollToUnits(stationUnitsList[nextIdx]);
    },
    [stationUnitsList, scrollToUnits]
  );

  const touchSwipeRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const handleSelectSlot = useCallback(
    (targetIdx: number) => {
      scrollToUnits(getScrollUnitsForIndex(targetIdx, livingCount));
    },
    [scrollToUnits, livingCount]
  );

  return (
    <div ref={wrapperRef} data-testid="showcase-scroll-track" className="relative w-full">
      <section
        ref={stageRef}
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          touchSwipeRef.current = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
            time: Date.now(),
          };
        }}
        onTouchEnd={(e) => {
          const start = touchSwipeRef.current;
          touchSwipeRef.current = null;
          if (!start || e.changedTouches.length !== 1 || !isMobile) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          const dt = Date.now() - start.time;
          if (dt < 700 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
            stepStation(dx < 0 ? 1 : -1);
          }
        }}
        data-testid="storyart-3d-living-room"
        data-scene-id={expState.sceneId}
        data-active-index={safeLivingIdx}
        data-active-collection={expState.activeCollectionIndex}
        data-total-artworks={livingCount}
        data-total-units={totalExperienceUnits}
        aria-label="Story Art Studio 3D Showroom and Gallery"
        className="relative !h-[100dvh] !max-h-[100dvh] !w-full !max-w-full overflow-hidden bg-[#EFE8DC]"
      >
        {expState.sceneId !== 'final-showcase' && (
          <h1 className="sr-only">
            Story Art Studio — Interactive 3D Living Room & Luxury Canvas Art Gallery
          </h1>
        )}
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
                  dpr={lowPower ? [1, 1.1] : isMobile ? [1, 1.25] : [1, 1.5]}
                  camera={{
                    position: [0.35, isMobile ? 1.44 : 1.48, isMobile ? 9.85 : 7.42],
                    fov: isMobile ? 70 : 46,
                    near: 0.1,
                    far: 130,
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
                  <fog attach="fog" args={['#EFE8DC', 62, 128]} />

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
                    showGalleryArtworks={expState.sceneId !== 'living-room' || galleryWarmed}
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

        <GalleryOverlayHud
          sceneId={expState.sceneId}
          collections={collections}
          activeCollectionIndex={expState.activeCollectionIndex}
          brandName={brandName}
          sections={sections}
          onBackToLivingRoom={() => handleSelectSlot(0)}
          onEnterGallery={() =>
            scrollToUnits(getScrollUnitsForGalleryOverview(livingCount, galleryCount))
          }
          onStepPrev={() => stepStation(-1)}
          onStepNext={() => stepStation(1)}
          canStepPrev={expState.sceneId !== 'living-room'}
          canStepNext={expState.sceneId !== 'final-showcase'}
        />
      </section>
    </div>
  );
}
