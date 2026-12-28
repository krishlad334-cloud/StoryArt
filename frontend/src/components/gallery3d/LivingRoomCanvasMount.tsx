'use client';

import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import { CanvasFrame3D } from './CanvasFrame3D';
import type { FeaturedCanvasProduct } from './types';

interface LivingRoomCanvasMountProps {
  product: FeaturedCanvasProduct | null;
  lowPower?: boolean;
  reducedMotion?: boolean;
}

const TARGET_POS = { x: 0.35, y: 2.04, z: 0.012 };

/**
 * Phase 2 + 3: Mounts the active database canvas artwork centered on the cream
 * living room wall above the sofa, entering smoothly from depth with GSAP rotation,
 * preserving natural artwork proportions and handling missing images gracefully.
 */
export function LivingRoomCanvasMount({
  product,
  lowPower = false,
  reducedMotion = false,
}: LivingRoomCanvasMountProps) {
  const canvasGroupRef = useRef<THREE.Group | null>(null);
  const accentLightRef = useRef<THREE.PointLight | null>(null);
  const completedIdRef = useRef<string | null>(null);
  const productId = product?.id ?? null;

  const animRef = useRef({
    x: reducedMotion ? TARGET_POS.x : 0.78,
    y: reducedMotion ? TARGET_POS.y : 2.24,
    z: reducedMotion ? TARGET_POS.z : 0.96,
    rotX: reducedMotion ? 0 : 0.055,
    rotY: reducedMotion ? 0 : -0.34,
    rotZ: reducedMotion ? 0 : 0.025,
    lightIntensity: reducedMotion ? 0.85 : 0.25,
  });

  const shadowStateRef = useRef({
    opacity: reducedMotion ? 0.56 : 0.16,
    scale: reducedMotion ? 1.0 : 1.32,
  });

  useEffect(() => {
    if (!productId) {
      completedIdRef.current = null;
      return undefined;
    }

    if (reducedMotion || completedIdRef.current === productId) {
      animRef.current = {
        x: TARGET_POS.x,
        y: TARGET_POS.y,
        z: TARGET_POS.z,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        lightIntensity: 0.85,
      };
      shadowStateRef.current = { opacity: 0.56, scale: 1.0 };
      completedIdRef.current = productId;
      return undefined;
    }

    animRef.current = {
      x: 0.78,
      y: 2.24,
      z: 0.96,
      rotX: 0.055,
      rotY: -0.34,
      rotZ: 0.025,
      lightIntensity: 0.25,
    };
    shadowStateRef.current = { opacity: 0.16, scale: 1.32 };

    const tl = gsap.timeline({
      delay: 0.25,
      onComplete: () => {
        completedIdRef.current = productId;
      },
    });
    tl.to(
      animRef.current,
      {
        x: TARGET_POS.x,
        y: TARGET_POS.y,
        z: TARGET_POS.z,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        lightIntensity: 0.85,
        duration: 1.85,
        ease: 'power3.out',
      },
      0
    );
    tl.to(
      shadowStateRef.current,
      {
        opacity: 0.56,
        scale: 1.0,
        duration: 1.85,
        ease: 'power3.out',
      },
      0
    );

    return () => {
      tl.kill();
    };
  }, [productId, reducedMotion]);

  useFrame(() => {
    if (!product) return;
    if (canvasGroupRef.current) {
      canvasGroupRef.current.position.set(
        animRef.current.x,
        animRef.current.y,
        animRef.current.z
      );
      canvasGroupRef.current.rotation.set(
        animRef.current.rotX,
        animRef.current.rotY,
        animRef.current.rotZ
      );
    }
    if (accentLightRef.current) {
      accentLightRef.current.intensity = animRef.current.lightIntensity;
    }
  });

  if (!product) {
    return null;
  }

  return (
    <group name="phase3-living-room-canvas">
      <pointLight
        ref={accentLightRef}
        position={[TARGET_POS.x, 3.15, 0.88]}
        color="#FFF3DC"
        intensity={0.25}
        distance={4.8}
        decay={2}
      />

      <group
        ref={canvasGroupRef}
        position={[animRef.current.x, animRef.current.y, animRef.current.z]}
        rotation={[animRef.current.rotX, animRef.current.rotY, animRef.current.rotZ]}
      >
        <CanvasFrame3D
          artworkUrl={product.imageUrl || ''}
          fallbackUrl={product.imageUrl ? product.fallbackImageUrl : ''}
          widthMeters={2.35}
          heightMeters={1.55}
          depthMeters={0.046}
          preserveAspect
          framed={false}
          shadowStateRef={shadowStateRef}
          castShadow={!lowPower}
        />
      </group>
    </group>
  );
}
