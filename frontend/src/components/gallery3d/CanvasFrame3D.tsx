'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getMultiPanelSpecs, type NormalizedCropRect } from './artworkCrops';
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
  /** Optional custom normalized sub-rectangle [x0, y0, x1, y1] overriding static crops. */
  cropRect?: NormalizedCropRect | null;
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
 * Creates a gallery-wrapped 3D BoxGeometry mapping sub-rect [x0, y0Top, x1, y1Bottom]
 * across front (+Z) while wrapping its 2.2% outer strips cleanly over all 4 edges.
 */
function createGalleryWrappedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  uvCrop: NormalizedCropRect = [0, 0, 1, 1]
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth);
  const uv = geo.attributes.uv;
  const norm = geo.attributes.normal;

  const [x0, y0Top, x1, y1Bottom] = uvCrop;
  const uMin = x0;
  const uMax = x1;
  const vMin = 1 - y1Bottom;
  const vMax = 1 - y0Top;
  const uSpan = Math.max(0.01, uMax - uMin);
  const vSpan = Math.max(0.01, vMax - vMin);
  const stripU = uSpan * 0.022;
  const stripV = vSpan * 0.022;

  for (let i = 0; i < uv.count; i += 1) {
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const u = uv.getX(i);
    const v = uv.getY(i);

    if (nx > 0.5) {
      uv.setXY(i, uMax - stripU + u * stripU, vMin + v * vSpan);
    } else if (nx < -0.5) {
      uv.setXY(i, uMin + u * stripU, vMin + v * vSpan);
    } else if (ny > 0.5) {
      uv.setXY(i, uMin + u * uSpan, vMax - stripV + v * stripV);
    } else if (ny < -0.5) {
      uv.setXY(i, uMin + u * uSpan, vMin + v * stripV);
    } else {
      uv.setXY(i, uMin + u * uSpan, vMin + v * vSpan);
    }
  }
  uv.needsUpdate = true;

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
 * Reusable physical 3D canvas system supporting both extracted single gallery-wrapped
 * canvases and staggered multi-panel arrangements (triptych & 5-piece sets), with
 * zero mockup room backgrounds inside frames, wrapped side edges, stretcher bars, and soft wall shadows.
 */
export function CanvasFrame3D({
  artworkUrl,
  fallbackUrl,
  widthMeters,
  heightMeters,
  depthMeters = 0.044,
  preserveAspect = true,
  cropRect = null,
  framed = false,
  frameTone = 'walnut',
  opacity = 1,
  shadowOpacity = 0.58,
  shadowScale = 1,
  shadowStateRef,
  motionStateRef,
  castShadow = true,
}: CanvasFrame3DProps) {
  const artworkTexture = useArtworkTexture(artworkUrl, fallbackUrl, cropRect);
  const weaveTextures = useMemo(() => getCanvasWeaveTextures('#F3ECE0', 10), []);
  const woodTextures = useMemo(() => getWoodPlankTextures(2, 2), []);
  const dropShadowTex = useMemo(() => getCanvasDropShadowTexture(), []);

  const shadowGroupRef = useRef<THREE.Group | null>(null);
  const finish = FRAME_FINISHES[frameTone] || FRAME_FINISHES.walnut;

  const multiPanelSpecs = useMemo(
    () => (cropRect ? null : getMultiPanelSpecs(artworkUrl)),
    [artworkUrl, cropRect]
  );

  const frontMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#E7DEC9',
        bumpMap: weaveTextures.bumpMap,
        bumpScale: 0.0022,
        roughness: 0.9,
        metalness: 0.0,
        envMapIntensity: 0.22,
        transparent: false,
        opacity: 1,
      }),
    [weaveTextures.bumpMap]
  );

  const backMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: woodTextures.map,
        color: '#6A513B',
        roughness: 0.84,
        transparent: false,
        opacity: 1,
      }),
    [woodTextures.map]
  );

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

  const shadowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: dropShadowTex,
        transparent: true,
        opacity: shadowOpacity,
        depthWrite: false,
      }),
    [dropShadowTex, shadowOpacity]
  );

  const boxMaterials = useMemo(() => [frontMat, backMat], [frontMat, backMat]);

  useEffect(() => {
    frontMat.map = artworkTexture;
    frontMat.color.set(artworkTexture ? '#FFFFFF' : '#E7DEC9');
    frontMat.needsUpdate = true;
  }, [artworkTexture, frontMat]);

  useEffect(() => {
    return () => {
      frontMat.dispose();
      backMat.dispose();
      stretcherMat.dispose();
      shadowMat.dispose();
    };
  }, [frontMat, backMat, stretcherMat, shadowMat]);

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

    if (shadowGroupRef.current) {
      shadowGroupRef.current.scale.set(activeShadowScale, activeShadowScale, 1);
    }
    shadowMat.opacity = activeShadowOp;

    const transparentNow = activeOpacity < 0.996;
    frontMat.opacity = activeOpacity;
    frontMat.transparent = transparentNow;
    backMat.opacity = activeOpacity;
    backMat.transparent = transparentNow;
    stretcherMat.opacity = activeOpacity;
    stretcherMat.transparent = transparentNow;
  });

  // Compute geometry list (1 panel for standard artwork, 3 or 5 physical staggered panels for triptychs/sets)
  const [finalWidth, finalHeight] = useMemo(() => {
    if (!preserveAspect || multiPanelSpecs) return [widthMeters, heightMeters];
    const aspect = getTextureAspect(artworkTexture);
    if (!aspect) return [widthMeters, heightMeters];
    const computedH = Number((widthMeters / aspect).toFixed(3));
    if (computedH > heightMeters * 1.22) {
      return [Number((heightMeters * aspect).toFixed(3)), heightMeters];
    }
    return [widthMeters, computedH];
  }, [artworkTexture, multiPanelSpecs, preserveAspect, widthMeters, heightMeters]);

  const panelGeometries = useMemo(() => {
    if (multiPanelSpecs && multiPanelSpecs.length > 0) {
      const spanW = widthMeters;
      return multiPanelSpecs.map((spec) => {
        const pW = Number((spec.widthFrac * spanW).toFixed(3));
        const pH = Number((pW * spec.heightToWidth).toFixed(3));
        return {
          geo: createGalleryWrappedBoxGeometry(pW, pH, depthMeters, spec.crop),
          w: pW,
          h: pH,
          x: Number((spec.centerXFrac * spanW).toFixed(3)),
          y: Number((spec.centerYFrac * spanW).toFixed(3)),
        };
      });
    }
    return [
      {
        geo: createGalleryWrappedBoxGeometry(finalWidth, finalHeight, depthMeters),
        w: finalWidth,
        h: finalHeight,
        x: 0,
        y: 0,
      },
    ];
  }, [multiPanelSpecs, widthMeters, finalWidth, finalHeight, depthMeters]);

  useEffect(() => {
    return () => {
      panelGeometries.forEach((p) => p.geo.dispose());
    };
  }, [panelGeometries]);

  const isTransparent = opacity < 0.999;
  const frameThickness = 0.022;
  const revealGap = 0.008;
  const frameDepth = depthMeters + 0.012;
  const outerW = framed ? finalWidth + revealGap * 2 + frameThickness * 2 : finalWidth;
  const outerH = framed ? finalHeight + revealGap * 2 + frameThickness * 2 : finalHeight;

  return (
    <group>
      {/* Feathered Gaussian Wall Contact Shadow(s) Beneath Each Physical Panel */}
      <group ref={shadowGroupRef}>
        {panelGeometries.map((panel, idx) => (
          <mesh
            key={`shadow-${idx}`}
            position={[panel.x - 0.036, panel.y - 0.044, -0.003]}
            material={shadowMat}
          >
            <planeGeometry args={[panel.w * 1.18, panel.h * 1.24]} />
          </mesh>
        ))}
      </group>

      {/* Gallery-Wrapped 3D Canvas Box(es) & Kiln-Dried Wooden Stretcher Backing */}
      {panelGeometries.map((panel, idx) => {
        const sInset = Math.min(0.032, panel.w * 0.08);
        const sW = Math.max(0.14, panel.w - sInset * 2);
        const sH = Math.max(0.18, panel.h - sInset * 2);
        return (
          <group key={`panel-${idx}`} position={[panel.x, panel.y, 0]}>
            <mesh
              geometry={panel.geo}
              material={boxMaterials}
              position={[0, 0, depthMeters * 0.5 + 0.004]}
              castShadow={castShadow}
              receiveShadow
            />
            {/* Physical Wooden Stretcher Bars on Back Surface (-Z) */}
            <group position={[0, 0, 0.005]}>
              <mesh position={[0, sH / 2 - 0.016, 0]} material={stretcherMat}>
                <boxGeometry args={[sW, 0.032, 0.011]} />
              </mesh>
              <mesh position={[0, -(sH / 2 - 0.016), 0]} material={stretcherMat}>
                <boxGeometry args={[sW, 0.032, 0.011]} />
              </mesh>
              <mesh position={[-(sW / 2 - 0.016), 0, 0]} material={stretcherMat}>
                <boxGeometry args={[0.032, Math.max(0.05, sH - 0.064), 0.011]} />
              </mesh>
              <mesh position={[sW / 2 - 0.016, 0, 0]} material={stretcherMat}>
                <boxGeometry args={[0.032, Math.max(0.05, sH - 0.064), 0.011]} />
              </mesh>
              {panel.w > 1.2 && (
                <mesh position={[0, 0, 0]} material={stretcherMat}>
                  <boxGeometry args={[0.032, Math.max(0.05, sH - 0.064), 0.011]} />
                </mesh>
              )}
            </group>
          </group>
        );
      })}

      {/* Optional Outer Decorative Frame (Disabled by Default for Unframed Gallery-Wrap Canvas) */}
      {framed && !multiPanelSpecs && (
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
