'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ArrowRight } from 'lucide-react';
import * as THREE from 'three';
import { SafeImage } from '@/components/ui/SafeImage';
import { detectDevicePerformanceTier } from '@/lib/devicePerformance';
import { LivingRoomScene } from './LivingRoomScene';
import { ProductInfoPanel } from './ProductInfoPanel';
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
 * Preserved identically from Phase 1/2 across desktop and mobile viewports.
 */
function WideInteriorCamera({
  isMobile,
  reducedMotion,
}: {
  isMobile: boolean;
  reducedMotion: boolean;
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

    scratchPos.copy(basePos);
    scratchPos.x += dampedRef.current.x * 0.065;
    scratchPos.y -= dampedRef.current.y * 0.03;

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

function LivingRoomFallback({
  product,
  loading,
  error,
  onRetry,
}: {
  product: FeaturedCanvasProduct | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <section
      data-testid="living-room-fallback"
      aria-label="Story Art Studio Living Room Showroom"
      className="relative h-[100dvh] w-full overflow-hidden bg-[#EFE8DC]"
    >
      <SafeImage
        src="/images/hero-gallery.jpg"
        fallbackSrc="/images/canvas-earth-horizon.jpg"
        alt="Story Art Studio sunlit cream living room showroom"
        width={1440}
        height={880}
        className="h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#102C25]/55 via-transparent to-transparent" />
      <ProductInfoPanel product={product} loading={loading} error={error} onRetry={onRetry} />
      <div className="absolute bottom-6 left-6 z-20 hidden sm:block">
        <Link
          href="/shop"
          className="inline-flex h-10 items-center gap-2 rounded-[3px] bg-[#183D34] px-4 text-xs font-semibold uppercase tracking-[0.1em] text-[#F7F2E7] hover:bg-[#102C25]"
        >
          <span>Explore Shop</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}

interface LivingRoomShowcaseProps {
  product: FeaturedCanvasProduct | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

/**
 * Phase 1 + 2 + 3 Full-Screen 3D Living Room Showcase with real database product
 * rendered on the central wall canvas and paired with the right-side ProductInfoPanel.
 */
export function LivingRoomShowcase({
  product,
  loading,
  error,
  onRetry,
}: LivingRoomShowcaseProps) {
  const [renderMode, setRenderMode] = useState<'pending' | 'webgl' | 'fallback'>('pending');
  const [isMobile, setIsMobile] = useState(false);
  const [lowPower, setLowPower] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);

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

  if (renderMode === 'fallback') {
    return (
      <LivingRoomFallback
        product={product}
        loading={loading}
        error={error}
        onRetry={onRetry}
      />
    );
  }

  return (
    <LivingRoomErrorBoundary
      fallback={
        <LivingRoomFallback
          product={product}
          loading={loading}
          error={error}
          onRetry={onRetry}
        />
      }
    >
      <section
        data-testid="storyart-3d-living-room"
        aria-label="Story Art Studio 3D Living Room"
        className="relative h-[100dvh] w-full overflow-hidden bg-[#EFE8DC]"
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

              <WideInteriorCamera isMobile={isMobile} reducedMotion={reducedMotion} />
              <LivingRoomScene
                product={product}
                lowPower={lowPower}
                reducedMotion={reducedMotion}
                showPhase2Canvas
              />
            </Canvas>
          </div>
        )}

        {/* Phase 3 Connected Real-Database Product Information Panel */}
        <ProductInfoPanel
          product={product}
          loading={loading}
          error={error}
          onRetry={onRetry}
        />
      </section>
    </LivingRoomErrorBoundary>
  );
}
