'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import type { MeshStandardMaterial } from 'three';
import { getCanvasWeaveTextures } from './proceduralTextures';
import { useArtworkTexture } from './useArtworkTexture';
import type { ShowcaseArtwork } from './types';

interface FramedCanvas3DProps {
  artworkUrl: string;
  fallbackUrl: string;
  widthMeters: number;
  heightMeters: number;
  frameTone?: ShowcaseArtwork['frameTone'];
  depthMeters?: number;
  opacity?: number;
  castShadow?: boolean;
}

const FRAME_FINISHES: Record<
  ShowcaseArtwork['frameTone'],
  { color: string; roughness: number; metalness: number; sideColor: string }
> = {
  brass: {
    color: '#B89B66',
    roughness: 0.34,
    metalness: 0.65,
    sideColor: '#E8DFCF',
  },
  walnut: {
    color: '#3B2B1E',
    roughness: 0.48,
    metalness: 0.08,
    sideColor: '#E6DCCA',
  },
  charcoal: {
    color: '#1E2422',
    roughness: 0.42,
    metalness: 0.28,
    sideColor: '#E4DDD0',
  },
};

/**
 * Museum-stretched 3D canvas print inside a subtly recessed architectural floater frame.
 * Features woven cotton-linen canvas bump texture, deep gallery box wrap, and realistic contact shadow.
 */
export function FramedCanvas3D({
  artworkUrl,
  fallbackUrl,
  widthMeters,
  heightMeters,
  frameTone = 'brass',
  depthMeters = 0.056,
  opacity = 1,
  castShadow = true,
}: FramedCanvas3DProps) {
  const artworkTexture = useArtworkTexture(artworkUrl, fallbackUrl);
  const weaveTextures = useMemo(() => getCanvasWeaveTextures('#EFE8DC', 10), []);
  const frontMaterialRef = useRef<MeshStandardMaterial | null>(null);
  const finish = FRAME_FINISHES[frameTone] || FRAME_FINISHES.brass;

  useEffect(() => {
    if (frontMaterialRef.current) {
      frontMaterialRef.current.needsUpdate = true;
    }
  }, [artworkTexture]);

  const isTransparent = opacity < 0.999;
  const frameThickness = 0.026;
  const revealGap = 0.014;
  const frameDepth = depthMeters + 0.014;
  const outerW = widthMeters + revealGap * 2 + frameThickness * 2;
  const outerH = heightMeters + revealGap * 2 + frameThickness * 2;

  return (
    <group>
      {/* Subtle wall ambient shadow directly behind the frame */}
      <mesh position={[0.025, -0.04, -0.008]}>
        <planeGeometry args={[outerW + 0.14, outerH + 0.14]} />
        <meshBasicMaterial
          color="#1D1712"
          transparent
          opacity={0.2 * opacity}
          depthWrite={false}
        />
      </mesh>

      {/* Recessed dark shadow channel behind canvas reveal */}
      <mesh position={[0, 0, frameDepth * 0.34]} receiveShadow>
        <boxGeometry args={[widthMeters + revealGap * 2, heightMeters + revealGap * 2, frameDepth * 0.55]} />
        <meshStandardMaterial
          color="#121413"
          roughness={0.92}
          transparent={isTransparent}
          opacity={opacity}
        />
      </mesh>

      {/* Gallery-wrapped canvas box sides */}
      <mesh position={[0, 0, depthMeters * 0.5 + 0.008]} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[widthMeters, heightMeters, depthMeters]} />
        <meshStandardMaterial
          color={finish.sideColor}
          map={weaveTextures.map}
          bumpMap={weaveTextures.bumpMap}
          bumpScale={0.004}
          roughness={0.86}
          transparent={isTransparent}
          opacity={opacity}
        />
      </mesh>

      {/* Front artwork canvas print with cotton-linen weave bump map */}
      <mesh position={[0, 0, depthMeters + 0.01]} receiveShadow>
        <planeGeometry args={[widthMeters - 0.004, heightMeters - 0.004]} />
        <meshStandardMaterial
          key={artworkTexture ? artworkTexture.uuid : 'loading-canvas'}
          ref={frontMaterialRef}
          map={artworkTexture}
          color={artworkTexture ? '#FFFFFF' : '#E7DEC9'}
          bumpMap={weaveTextures.bumpMap}
          bumpScale={0.0025}
          roughness={0.76}
          metalness={0.02}
          transparent={isTransparent}
          opacity={opacity}
        />
      </mesh>

      {/* 4 Architectural Floater Frame Bars (top, bottom, left, right) */}
      {/* Top */}
      <mesh
        position={[0, heightMeters / 2 + revealGap + frameThickness / 2, frameDepth * 0.5]}
        castShadow={castShadow}
        receiveShadow
      >
        <boxGeometry args={[outerW, frameThickness, frameDepth]} />
        <meshStandardMaterial
          color={finish.color}
          roughness={finish.roughness}
          metalness={finish.metalness}
          transparent={isTransparent}
          opacity={opacity}
        />
      </mesh>
      {/* Bottom */}
      <mesh
        position={[0, -(heightMeters / 2 + revealGap + frameThickness / 2), frameDepth * 0.5]}
        castShadow={castShadow}
        receiveShadow
      >
        <boxGeometry args={[outerW, frameThickness, frameDepth]} />
        <meshStandardMaterial
          color={finish.color}
          roughness={finish.roughness}
          metalness={finish.metalness}
          transparent={isTransparent}
          opacity={opacity}
        />
      </mesh>
      {/* Left */}
      <mesh
        position={[-(widthMeters / 2 + revealGap + frameThickness / 2), 0, frameDepth * 0.5]}
        castShadow={castShadow}
        receiveShadow
      >
        <boxGeometry args={[frameThickness, outerH - frameThickness * 2, frameDepth]} />
        <meshStandardMaterial
          color={finish.color}
          roughness={finish.roughness}
          metalness={finish.metalness}
          transparent={isTransparent}
          opacity={opacity}
        />
      </mesh>
      {/* Right */}
      <mesh
        position={[widthMeters / 2 + revealGap + frameThickness / 2, 0, frameDepth * 0.5]}
        castShadow={castShadow}
        receiveShadow
      >
        <boxGeometry args={[frameThickness, outerH - frameThickness * 2, frameDepth]} />
        <meshStandardMaterial
          color={finish.color}
          roughness={finish.roughness}
          metalness={finish.metalness}
          transparent={isTransparent}
          opacity={opacity}
        />
      </mesh>
    </group>
  );
}
