'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ArtGalleryScene } from './ArtGalleryScene';
import { CanvasProductShowcase } from './CanvasProductShowcase';
import { FinalGalleryScene } from './FinalGalleryScene';
import { LivingRoomScene } from './LivingRoomScene';
import type { ShowcaseArtwork } from './types';

interface GalleryWorldCanvasProps {
  artworks: ShowcaseArtwork[];
  progressRef: React.MutableRefObject<number>;
  lowPower?: boolean;
  isMobile?: boolean;
  onCanvasReady?: () => void;
}

interface CameraKeyframe {
  t: number;
  pos: THREE.Vector3;
  lookAt: THREE.Vector3;
}

// Unified continuous camera path: Living Room -> Central Canvas Showcase -> Left Hallway -> Art Gallery -> Grand Atrium
const KEYFRAMES: CameraKeyframe[] = [
  { t: 0.0, pos: new THREE.Vector3(0.75, 1.4, 7.15), lookAt: new THREE.Vector3(0.55, 1.54, 0.2) },
  { t: 0.13, pos: new THREE.Vector3(0.72, 1.62, 5.05), lookAt: new THREE.Vector3(0.72, 1.76, 0.08) },
  { t: 0.255, pos: new THREE.Vector3(0.72, 1.94, 3.45), lookAt: new THREE.Vector3(0.72, 1.98, 0.04) },
  { t: 0.39, pos: new THREE.Vector3(0.92, 1.95, 3.25), lookAt: new THREE.Vector3(0.72, 2.0, 0.04) },
  { t: 0.53, pos: new THREE.Vector3(0.15, 1.88, 3.05), lookAt: new THREE.Vector3(0.35, 1.94, -0.1) },
  { t: 0.59, pos: new THREE.Vector3(-3.92, 1.8, 0.9), lookAt: new THREE.Vector3(-3.98, 1.82, -8.5) },
  { t: 0.625, pos: new THREE.Vector3(-3.98, 1.86, -5.8), lookAt: new THREE.Vector3(-3.98, 1.86, -15.5) },
  { t: 0.66, pos: new THREE.Vector3(-3.25, 1.9, -8.8), lookAt: new THREE.Vector3(-7.75, 1.96, -10.5) },
  { t: 0.72, pos: new THREE.Vector3(-4.75, 1.9, -13.3), lookAt: new THREE.Vector3(-0.25, 1.96, -15.0) },
  { t: 0.77, pos: new THREE.Vector3(-3.25, 1.9, -17.8), lookAt: new THREE.Vector3(-7.75, 1.96, -19.5) },
  { t: 0.82, pos: new THREE.Vector3(-4.75, 1.9, -22.3), lookAt: new THREE.Vector3(-0.25, 1.96, -24.0) },
  { t: 0.87, pos: new THREE.Vector3(-3.25, 1.9, -26.8), lookAt: new THREE.Vector3(-7.75, 1.96, -28.5) },
  { t: 0.94, pos: new THREE.Vector3(-3.98, 1.92, -31.2), lookAt: new THREE.Vector3(-3.98, 1.96, -37.82) },
  { t: 1.0, pos: new THREE.Vector3(-3.98, 1.92, -32.2), lookAt: new THREE.Vector3(-3.98, 1.98, -37.82) },
];

function mapProgressToSplineU(t: number): number {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  const count = KEYFRAMES.length;
  for (let i = 0; i < count - 1; i += 1) {
    const startT = KEYFRAMES[i].t;
    const endT = KEYFRAMES[i + 1].t;
    if (clamped <= endT || i === count - 2) {
      const span = Math.max(0.0001, endT - startT);
      const localAlpha = THREE.MathUtils.clamp((clamped - startT) / span, 0, 1);
      return (i + localAlpha) / (count - 1);
    }
  }
  return 1;
}

function CameraRig({
  progressRef,
  isMobile,
}: {
  progressRef: React.MutableRefObject<number>;
  isMobile: boolean;
}) {
  const { camera, size } = useThree();
  const smoothedProgressRef = useRef(progressRef.current);
  const pointerRef = useRef({ x: 0, y: 0 });
  const dampedPointerRef = useRef({ x: 0, y: 0 });

  const cameraCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        KEYFRAMES.map((k) => k.pos),
        false,
        'catmullrom',
        0.35
      ),
    []
  );
  const lookAtCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        KEYFRAMES.map((k) => k.lookAt),
        false,
        'catmullrom',
        0.35
      ),
    []
  );

  const scratchPos = useMemo(() => new THREE.Vector3(), []);
  const scratchTarget = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (isMobile || typeof window === 'undefined') return undefined;
    const onMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerRef.current.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [isMobile]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    const targetProgress = THREE.MathUtils.clamp(progressRef.current, 0, 1);

    smoothedProgressRef.current = THREE.MathUtils.damp(
      smoothedProgressRef.current,
      targetProgress,
      6.5,
      dt
    );

    dampedPointerRef.current.x = THREE.MathUtils.damp(
      dampedPointerRef.current.x,
      pointerRef.current.x,
      4.5,
      dt
    );
    dampedPointerRef.current.y = THREE.MathUtils.damp(
      dampedPointerRef.current.y,
      pointerRef.current.y,
      4.5,
      dt
    );

    const u = mapProgressToSplineU(smoothedProgressRef.current);
    cameraCurve.getPoint(u, scratchPos);
    lookAtCurve.getPoint(u, scratchTarget);

    const parallaxScale = isMobile ? 0 : 1;
    scratchPos.x += dampedPointerRef.current.x * 0.075 * parallaxScale;
    scratchPos.y -= dampedPointerRef.current.y * 0.035 * parallaxScale;

    if (camera instanceof THREE.PerspectiveCamera) {
      const portraitNarrow = size.width < 768;
      const desiredFov = portraitNarrow ? 62 : size.width < 1100 ? 52 : 46;
      if (Math.abs(camera.fov - desiredFov) > 0.25) {
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      }
    }

    camera.position.copy(scratchPos);
    camera.lookAt(scratchTarget);
  });

  return null;
}

/**
 * Full-screen photoreal WebGL Three.js environment uniting Living Room,
 * Corridor Transition, Luxury Art Gallery, and Grand Exhibition Atrium.
 */
export function GalleryWorldCanvas({
  artworks,
  progressRef,
  lowPower = false,
  isMobile = false,
  onCanvasReady,
}: GalleryWorldCanvasProps) {
  return (
    <Canvas
      shadows={!lowPower}
      dpr={lowPower ? [1, 1.15] : isMobile ? [1, 1.35] : [1, 1.75]}
      camera={{ position: [0.75, 1.4, 7.15], fov: isMobile ? 62 : 46, near: 0.1, far: 90 }}
      gl={{
        antialias: !lowPower,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.02,
      }}
      onCreated={() => {
        onCanvasReady?.();
      }}
      className="h-full w-full"
    >
      <color attach="background" args={['#EFE8DC']} />
      <fog attach="fog" args={['#EFE8DC', 20, 50]} />

      {/* Warm Ambient Daylight + Sky/Floor Bounce */}
      <ambientLight intensity={0.68} color="#FFFBF4" />
      <hemisphereLight args={['#FFFDF8', '#A6957E', 0.85]} />

      <CameraRig progressRef={progressRef} isMobile={isMobile} />

      <LivingRoomScene lowPower={lowPower} />
      <CanvasProductShowcase artworks={artworks} progressRef={progressRef} lowPower={lowPower} />
      <ArtGalleryScene progressRef={progressRef} lowPower={lowPower} />
      <FinalGalleryScene artworks={artworks} progressRef={progressRef} lowPower={lowPower} />
    </Canvas>
  );
}
