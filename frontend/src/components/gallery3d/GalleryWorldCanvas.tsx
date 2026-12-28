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

const KEYFRAMES: CameraKeyframe[] = [
  { t: 0.0, pos: new THREE.Vector3(1.85, 1.62, 8.65), lookAt: new THREE.Vector3(-0.45, 1.58, 0.4) },
  { t: 0.14, pos: new THREE.Vector3(0.35, 1.72, 5.2), lookAt: new THREE.Vector3(-0.35, 1.76, 0.15) },
  { t: 0.255, pos: new THREE.Vector3(-0.3, 1.84, 3.65), lookAt: new THREE.Vector3(-0.28, 1.88, 0.12) },
  { t: 0.39, pos: new THREE.Vector3(-0.08, 1.86, 3.4), lookAt: new THREE.Vector3(-0.26, 1.9, 0.12) },
  { t: 0.54, pos: new THREE.Vector3(0.55, 1.82, 3.1), lookAt: new THREE.Vector3(0.55, 1.86, -0.35) },
  { t: 0.61, pos: new THREE.Vector3(3.75, 1.82, 1.05), lookAt: new THREE.Vector3(3.6, 1.86, -5.2) },
  { t: 0.66, pos: new THREE.Vector3(4.25, 1.84, -4.4), lookAt: new THREE.Vector3(0.85, 1.88, -6.2) },
  { t: 0.72, pos: new THREE.Vector3(4.15, 1.84, -8.4), lookAt: new THREE.Vector3(7.65, 1.88, -10.2) },
  { t: 0.77, pos: new THREE.Vector3(4.25, 1.84, -12.4), lookAt: new THREE.Vector3(0.85, 1.88, -14.2) },
  { t: 0.82, pos: new THREE.Vector3(4.15, 1.84, -16.4), lookAt: new THREE.Vector3(7.65, 1.88, -18.2) },
  { t: 0.87, pos: new THREE.Vector3(4.45, 1.86, -20.2), lookAt: new THREE.Vector3(2.45, 1.92, -23.0) },
  { t: 0.94, pos: new THREE.Vector3(4.2, 1.88, -24.8), lookAt: new THREE.Vector3(4.2, 1.96, -31.88) },
  { t: 1.0, pos: new THREE.Vector3(4.2, 1.88, -25.45), lookAt: new THREE.Vector3(4.2, 1.98, -31.88) },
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

    // Subtle human-eye micro-parallax on desktop
    const parallaxScale = isMobile ? 0 : 1;
    scratchPos.x += dampedPointerRef.current.x * 0.085 * parallaxScale;
    scratchPos.y -= dampedPointerRef.current.y * 0.04 * parallaxScale;

    if (camera instanceof THREE.PerspectiveCamera) {
      const portraitNarrow = size.width < 768;
      const desiredFov = portraitNarrow ? 58 : size.width < 1100 ? 48 : 44;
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
 * Unified WebGL Three.js scene rendering all 4 interconnected luxury environments.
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
      camera={{ position: [1.85, 1.62, 8.65], fov: isMobile ? 58 : 44, near: 0.1, far: 80 }}
      gl={{
        antialias: !lowPower,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.04,
      }}
      onCreated={() => {
        onCanvasReady?.();
      }}
      className="h-full w-full"
    >
      <color attach="background" args={['#EFE7D9']} />
      <fog attach="fog" args={['#EFE7D9', 18, 44]} />

      {/* Warm Physical Architectural Daylight + Ambient Bounce */}
      <ambientLight intensity={0.62} color="#FFFBF4" />
      <hemisphereLight args={['#FFFDF7', '#9F8E77', 0.85]} />

      {/* Natural Golden Window Sunlight Casting Soft Shadows Across Living Room */}
      <directionalLight
        position={[-7.5, 4.6, 5.4]}
        intensity={1.75}
        color="#FFF3DF"
        castShadow={!lowPower}
        shadow-mapSize={[lowPower ? 512 : 1024, lowPower ? 512 : 1024]}
        shadow-bias={-0.0005}
        shadow-camera-near={1}
        shadow-camera-far={22}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={5}
        shadow-camera-bottom={-3}
      />

      {/* Warm Soft Rim Light from Living Room Arc Lamp */}
      <pointLight position={[1.5, 2.0, 5.0]} color="#FFE3B8" intensity={0.85} distance={7.5} decay={2} />

      <CameraRig progressRef={progressRef} isMobile={isMobile} />

      <LivingRoomScene lowPower={lowPower} />
      <CanvasProductShowcase artworks={artworks} progressRef={progressRef} lowPower={lowPower} />
      <ArtGalleryScene progressRef={progressRef} lowPower={lowPower} />
      <FinalGalleryScene artworks={artworks} progressRef={progressRef} lowPower={lowPower} />
    </Canvas>
  );
}
