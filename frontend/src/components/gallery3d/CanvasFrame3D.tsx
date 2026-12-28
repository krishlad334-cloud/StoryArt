'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import type { MeshStandardMaterial } from 'three';
import { getCanvasWeaveTextures } from './proceduralTextures';
import { useArtworkTexture } from './useArtworkTexture';
import type { ShowcaseArtwork } from './types';

interface CanvasFrame3DProps {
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
    color: '#A98C57',
    roughness: 0.34,
    metalness: 0.65,
    sideColor: '#EAE1D2',
  },
  walnut: {
    color: '#34261B',
    roughness: 0.48,
    metalness: 0.1,
    sideColor: '#E7DDD0',
  },
  charcoal: {
    color: '#191B1A',
    roughness: 0.38,
    metalness: 0.32,
    sideColor: '#E5DFD3',
  },
};

/**
 * Museum-grade extruded 3D canvas frame with woven linen relief bump map,
 * recessed dark float reveal channel, slim matte architectural outer rails,
 * and wall contact shadow.
 */
export function CanvasFrame3D({
  artworkUrl,
  fallbackUrl,
  widthMeters,
  heightMeters,
  frameTone = 'charcoal',
  depthMeters = 0.048,
  opacity = 1,
  castShadow = true,
}: CanvasFrame3DProps) {
  const artworkTexture = useArtworkTexture(artworkUrl, fallbackUrl);
  const weaveTextures = useMemo(() => getCanvasWeaveTextures('#EFE8DC', 10), []);
  const frontMaterialRef = useRef<MeshStandardMaterial | null>(null);
  const finish = FRAME_FINISHES[frameTone] || FRAME_FINISHES.charcoal;

  useEffect(() => {
    if (frontMaterialRef.current) {
      frontMaterialRef.current.needsUpdate = true;
    }
  }, [artworkTexture]);

  const isTransparent = opacity < 0.999;
  const frameThickness = 0.022;
  const revealGap = 0.009;
  const frameDepth = depthMeters + 0.014;
  const outerW = widthMeters + revealGap * 2 + frameThickness * 2;
  const outerH = heightMeters + revealGap * 2 + frameThickness * 2;

  return (
    <group>
      {/* Natural ambient contact shadow directly against the wall */}
      <mesh position={[0.022, -0.036, -0.006]}>
        <planeGeometry args={[outerW + 0.14, outerH + 0.14]} />
        <meshBasicMaterial
          color="#1D1813"
          transparent
          opacity={0.22 * opacity}
          depthWrite={false}
        />
      </mesh>

      {/* Recessed dark shadow channel between canvas edge & floater frame */}
      <mesh position={[0, 0, frameDepth * 0.34]} receiveShadow>
        <boxGeometry
          args={[
            widthMeters + revealGap * 2,
            heightMeters + revealGap * 2,
            frameDepth * 0.56,
          ]}
        />
        <meshStandardMaterial
          color="#101211"
          roughness={0.94}
          transparent={isTransparent}
          opacity={opacity}
        />
      </mesh>

      {/* Gallery-wrapped 3D canvas stretcher box sides */}
      <mesh position={[0, 0, depthMeters * 0.5 + 0.006]} castShadow={castShadow} receiveShadow>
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

      {/* High-resolution front canvas print with textile weave relief */}
      <mesh position={[0, 0, depthMeters + 0.008]} receiveShadow>
        <planeGeometry args={[widthMeters - 0.003, heightMeters - 0.003]} />
        <meshStandardMaterial
          key={artworkTexture ? artworkTexture.uuid : 'loading-canvas'}
          ref={frontMaterialRef}
          map={artworkTexture}
          color={artworkTexture ? '#FFFFFF' : '#E7DEC9'}
          bumpMap={weaveTextures.bumpMap}
          bumpScale={0.0022}
          roughness={0.74}
          metalness={0.02}
          transparent={isTransparent}
          opacity={opacity}
        />
      </mesh>

      {/* Slim Architectural Outer Frame Bars (top, bottom, left, right) */}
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
