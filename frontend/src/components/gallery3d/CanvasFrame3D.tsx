'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getCanvasDropShadowTexture,
  getCanvasWeaveTextures,
  getWoodPlankTextures,
} from './proceduralTextures';
import { useArtworkTexture } from './useArtworkTexture';
import type { ShowcaseArtwork } from './types';

export interface CanvasFrame3DProps {
  artworkUrl: string;
  fallbackUrl: string;
  /** Target physical width in meters (if preserveAspect is true, height adjusts from image aspect). */
  widthMeters: number;
  /** Target fallback height in meters before/without aspect adjustment. */
  heightMeters: number;
  /** Optional physical canvas depth in meters (default 0.044m museum gallery wrap). */
  depthMeters?: number;
  /** Preserve the loaded artwork image's natural aspect ratio without stretching. */
  preserveAspect?: boolean;
  /** Optional outer decorative frame (defaults to false for clean unframed gallery-wrapped canvas). */
  framed?: boolean;
  frameTone?: ShowcaseArtwork['frameTone'];
  opacity?: number;
  shadowOpacity?: number;
  shadowScale?: number;
  shadowStateRef?: React.MutableRefObject<{ opacity: number; scale: number }>;
  motionStateRef?: React.MutableRefObject<{
    opacity: number;
    shadowOpacity: number;
    shadowScale: number;
  }>;
  castShadow?: boolean;
}

const FRAME_FINISHES: Record<
  ShowcaseArtwork['frameTone'],
  { color: string; roughness: number; metalness: number }
> = {
  brass: { color: '#A98C57', roughness: 0.34, metalness: 0.65 },
  walnut: { color: '#3E2B1E', roughness: 0.48, metalness: 0.1 },
  charcoal: { color: '#1B1D1C', roughness: 0.38, metalness: 0.32 },
};

/**
 * Creates a gallery-wrapped 3D BoxGeometry whose front (+Z) shows the full artwork [0..1],
 * side edges (+X, -X, +Y, -Y) cleanly wrap the outer 2.5% artwork edge strips around the
 * physical depth, and back (-Z) uses material group 1 (hardwood stretcher & backing).
 */
function createGalleryWrappedBoxGeometry(
  width: number,
  height: number,
  depth: number
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth);
  const uv = geo.attributes.uv;
  const norm = geo.attributes.normal;

  for (let i = 0; i < uv.count; i += 1) {
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const u = uv.getX(i);
    const v = uv.getY(i);

    if (nx > 0.5) {
      // Right edge wraps rightmost 2.5% strip
      uv.setXY(i, 0.975 + u * 0.024, v);
    } else if (nx < -0.5) {
      // Left edge wraps leftmost 2.5% strip
      uv.setXY(i, 0.001 + u * 0.024, v);
    } else if (ny > 0.5) {
      // Top edge wraps top 2.5% strip
      uv.setXY(i, u, 0.975 + v * 0.024);
    } else if (ny < -0.5) {
      // Bottom edge wraps bottom 2.5% strip
      uv.setXY(i, u, 0.001 + v * 0.024);
    }
  }
  uv.needsUpdate = true;

  // BoxGeometry creates 6 groups (0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z front, 5:-Z back)
  geo.clearGroups();
  for (let face = 0; face < 6; face += 1) {
    geo.addGroup(face * 6, 6, face === 5 ? 1 : 0);
  }

  return geo;
}

function getTextureAspect(tex: THREE.Texture | null): number | null {
  if (!tex?.image) return null;
  const img = tex.image as {
    naturalWidth?: number;
    naturalHeight?: number;
    width?: number;
    height?: number;
  };
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w > 0 && h > 0) {
    return w / h;
  }
  return null;
}

/**
 * Reusable physical 3D canvas system with front artwork surface, gallery-wrapped side
 * edges, kiln-dried wood stretcher back surface, woven canvas relief, aspect-ratio
 * preservation, and soft Gaussian wall shadow.
 */
export function CanvasFrame3D({
  artworkUrl,
  fallbackUrl,
  widthMeters,
  heightMeters,
  depthMeters = 0.044,
  preserveAspect = true,
  framed = false,
  frameTone = 'walnut',
  opacity = 1,
  shadowOpacity = 0.58,
  shadowScale = 1,
  shadowStateRef,
  motionStateRef,
  castShadow = true,
}: CanvasFrame3DProps) {
  const artworkTexture = useArtworkTexture(artworkUrl, fallbackUrl);
  const weaveTextures = useMemo(() => getCanvasWeaveTextures('#F3ECE0', 10), []);
  const woodTextures = useMemo(() => getWoodPlankTextures(2, 2), []);
  const dropShadowTex = useMemo(() => getCanvasDropShadowTexture(), []);

  const frontMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const backMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const shadowMeshRef = useRef<THREE.Mesh | null>(null);
  const shadowMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const finish = FRAME_FINISHES[frameTone] || FRAME_FINISHES.walnut;

  const stretcherMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: woodTextures.map,
        color: '#9E7D5A',
        roughness: 0.78,
        transparent: false,
        opacity: 1,
      }),
    [woodTextures.map]
  );

  useEffect(() => {
    return () => {
      stretcherMat.dispose();
    };
  }, [stretcherMat]);

  useFrame(() => {
    const activeOpacity = motionStateRef ? motionStateRef.current.opacity * opacity : opacity;
    const activeShadowOp = motionStateRef
      ? motionStateRef.current.shadowOpacity
      : shadowStateRef
        ? shadowStateRef.current.opacity * opacity
        : shadowOpacity * opacity;
    const activeShadowScale = motionStateRef
      ? motionStateRef.current.shadowScale
      : shadowStateRef
        ? shadowStateRef.current.scale
        : shadowScale;

    if (shadowMeshRef.current) {
      shadowMeshRef.current.scale.set(activeShadowScale, activeShadowScale, 1);
    }
    if (shadowMatRef.current) {
      shadowMatRef.current.opacity = activeShadowOp;
    }

    const transparentNow = activeOpacity < 0.996;
    if (frontMatRef.current) {
      frontMatRef.current.opacity = activeOpacity;
      frontMatRef.current.transparent = transparentNow;
    }
    if (backMatRef.current) {
      backMatRef.current.opacity = activeOpacity;
      backMatRef.current.transparent = transparentNow;
    }
    stretcherMat.opacity = activeOpacity;
    stretcherMat.transparent = transparentNow;
  });

  const [finalWidth, finalHeight] = useMemo(() => {
    if (!preserveAspect) return [widthMeters, heightMeters];
    const aspect = getTextureAspect(artworkTexture);
    if (!aspect) return [widthMeters, heightMeters];
    const computedH = Number((widthMeters / aspect).toFixed(3));
    if (computedH > heightMeters * 1.25) {
      return [Number((heightMeters * aspect).toFixed(3)), heightMeters];
    }
    return [widthMeters, computedH];
  }, [artworkTexture, preserveAspect, widthMeters, heightMeters]);

  const wrappedCanvasGeo = useMemo(
    () => createGalleryWrappedBoxGeometry(finalWidth, finalHeight, depthMeters),
    [finalWidth, finalHeight, depthMeters]
  );

  useEffect(() => {
    return () => {
      wrappedCanvasGeo.dispose();
    };
  }, [wrappedCanvasGeo]);

  useEffect(() => {
    if (frontMatRef.current) {
      frontMatRef.current.map = artworkTexture;
      frontMatRef.current.color.set(artworkTexture ? '#FFFFFF' : '#E7DEC9');
      frontMatRef.current.needsUpdate = true;
    }
  }, [artworkTexture]);

  const isTransparent = opacity < 0.999;
  const frameThickness = 0.022;
  const revealGap = 0.008;
  const frameDepth = depthMeters + 0.012;
  const outerW = framed ? finalWidth + revealGap * 2 + frameThickness * 2 : finalWidth;
  const outerH = framed ? finalHeight + revealGap * 2 + frameThickness * 2 : finalHeight;

  const stretcherInset = 0.035;
  const stretcherW = Math.max(0.2, finalWidth - stretcherInset * 2);
  const stretcherH = Math.max(0.2, finalHeight - stretcherInset * 2);

  return (
    <group>
      {/* Feathered Gaussian Wall Contact Shadow (Offset Down-Left Away From Right Window Sun) */}
      <mesh
        ref={shadowMeshRef}
        position={[-0.038, -0.046, -0.003]}
        scale={[shadowScale, shadowScale, 1]}
      >
        <planeGeometry args={[outerW * 1.18, outerH * 1.24]} />
        <meshBasicMaterial
          ref={shadowMatRef}
          map={dropShadowTex}
          transparent
          opacity={shadowOpacity * opacity}
          depthWrite={false}
        />
      </mesh>

      {/* Gallery-Wrapped 3D Canvas Box (Front Art + Wrapped Edges + Back Kraft Backing) */}
      <mesh
        geometry={wrappedCanvasGeo}
        position={[0, 0, depthMeters * 0.5 + 0.004]}
        castShadow={castShadow}
        receiveShadow
      >
        <meshStandardMaterial
          ref={frontMatRef}
          attach="material-0"
          map={artworkTexture}
          color={artworkTexture ? '#FFFFFF' : '#E7DEC9'}
          bumpMap={weaveTextures.bumpMap}
          bumpScale={0.0022}
          roughness={0.76}
          metalness={0.02}
          envMapIntensity={0.45}
          transparent={isTransparent}
          opacity={opacity}
        />
        <meshStandardMaterial
          ref={backMatRef}
          attach="material-1"
          map={woodTextures.map}
          color="#6A513B"
          roughness={0.84}
          transparent={isTransparent}
          opacity={opacity}
        />
      </mesh>

      {/* Physical Kiln-Dried Wooden Stretcher Frame Bars on Back Surface (-Z) */}
      <group position={[0, 0, 0.005]}>
        <mesh position={[0, stretcherH / 2 - 0.018, 0]} material={stretcherMat}>
          <boxGeometry args={[stretcherW, 0.036, 0.012]} />
        </mesh>
        <mesh position={[0, -(stretcherH / 2 - 0.018), 0]} material={stretcherMat}>
          <boxGeometry args={[stretcherW, 0.036, 0.012]} />
        </mesh>
        <mesh position={[-(stretcherW / 2 - 0.018), 0, 0]} material={stretcherMat}>
          <boxGeometry args={[0.036, stretcherH - 0.072, 0.012]} />
        </mesh>
        <mesh position={[stretcherW / 2 - 0.018, 0, 0]} material={stretcherMat}>
          <boxGeometry args={[0.036, stretcherH - 0.072, 0.012]} />
        </mesh>
        {finalWidth > 1.2 && (
          <mesh position={[0, 0, 0]} material={stretcherMat}>
            <boxGeometry args={[0.036, stretcherH - 0.072, 0.012]} />
          </mesh>
        )}
      </group>

      {/* Optional Outer Decorative Frame (Disabled by Default for Unframed Gallery-Wrap Canvas) */}
      {framed && (
        <group>
          <mesh position={[0, 0, frameDepth * 0.34]} receiveShadow>
            <boxGeometry
              args={[
                finalWidth + revealGap * 2,
                finalHeight + revealGap * 2,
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
          <mesh
            position={[0, finalHeight / 2 + revealGap + frameThickness / 2, frameDepth * 0.5]}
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
            position={[0, -(finalHeight / 2 + revealGap + frameThickness / 2), frameDepth * 0.5]}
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
            position={[-(finalWidth / 2 + revealGap + frameThickness / 2), 0, frameDepth * 0.5]}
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
            position={[finalWidth / 2 + revealGap + frameThickness / 2, 0, frameDepth * 0.5]}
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
      )}
    </group>
  );
}
