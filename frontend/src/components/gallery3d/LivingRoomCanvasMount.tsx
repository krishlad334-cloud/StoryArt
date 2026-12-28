'use client';

import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import { CanvasFrame3D } from './CanvasFrame3D';
import { CANVAS_TARGET_POS, computeShowcaseScrollPose } from './scrollProgressMath';
import type { FeaturedCanvasProduct } from './types';

interface LivingRoomCanvasMountProps {
  product: FeaturedCanvasProduct | null;
  scrollStateRef?: React.MutableRefObject<{ u: number; targetU?: number }>;
  totalProducts?: number;
  lowPower?: boolean;
  reducedMotion?: boolean;
}

/**
 * Phase 2 + 3 + 4: Mounts the active database canvas artwork on the central cream
 * living room wall above the sofa, entering gracefully on arrival and transitioning
 * smoothly out and in one artwork at a time in lockstep with GSAP ScrollTrigger.
 */
export function LivingRoomCanvasMount({
  product,
  scrollStateRef,
  totalProducts = 1,
  lowPower = false,
  reducedMotion = false,
}: LivingRoomCanvasMountProps) {
  const canvasGroupRef = useRef<THREE.Group | null>(null);
  const accentLightRef = useRef<THREE.PointLight | null>(null);
  const introDoneRef = useRef(false);

  const introRef = useRef({
    mix: reducedMotion ? 0 : 1,
  });

  const motionStateRef = useRef({
    opacity: 1,
    shadowOpacity: reducedMotion ? 0.56 : 0.16,
    shadowScale: reducedMotion ? 1.0 : 1.32,
  });

  const productId = product?.id ?? null;

  useEffect(() => {
    if (!productId) {
      introDoneRef.current = false;
      return undefined;
    }

    const currentU = scrollStateRef
      ? scrollStateRef.current.targetU ?? scrollStateRef.current.u
      : 0;
    if (reducedMotion || introDoneRef.current || currentU > 0.03) {
      introRef.current.mix = 0;
      introDoneRef.current = true;
      return undefined;
    }

    introRef.current.mix = 1;
    const tween = gsap.to(introRef.current, {
      mix: 0,
      delay: 0.2,
      duration: 1.65,
      ease: 'power3.out',
      onComplete: () => {
        introDoneRef.current = true;
      },
    });

    return () => {
      tween.kill();
    };
  }, [productId, reducedMotion, scrollStateRef]);

  useFrame((_, delta) => {
    if (!product) return;

    const dt = Math.min(delta, 0.2);
    let u = 0;

    if (totalProducts > 1 && scrollStateRef) {
      const targetU = scrollStateRef.current.targetU ?? scrollStateRef.current.u;
      if (reducedMotion) {
        scrollStateRef.current.u = targetU;
      } else if (Math.abs(targetU - scrollStateRef.current.u) > 1.25) {
        // Large programmatic jump (dot click): arrive smoothly on the target artwork instead of skipping mid-air
        scrollStateRef.current.u = Math.max(0, targetU - 0.14);
      } else {
        scrollStateRef.current.u = THREE.MathUtils.damp(
          scrollStateRef.current.u,
          targetU,
          14,
          dt
        );
      }
      u = scrollStateRef.current.u;
    }

    if (u >= 0.03 && introRef.current.mix > 0) {
      introRef.current.mix = 0;
      introDoneRef.current = true;
    }

    const pose = computeShowcaseScrollPose(u, totalProducts, reducedMotion);
    const introMix = u < 0.03 && !reducedMotion ? introRef.current.mix : 0;

    const finalX = THREE.MathUtils.lerp(pose.x, 0.78, introMix);
    const finalY = THREE.MathUtils.lerp(pose.y, 2.24, introMix);
    const finalZ = THREE.MathUtils.lerp(pose.z, 0.96, introMix);
    const finalRotX = THREE.MathUtils.lerp(pose.rotX, 0.055, introMix);
    const finalRotY = THREE.MathUtils.lerp(pose.rotY, -0.34, introMix);
    const finalRotZ = THREE.MathUtils.lerp(pose.rotZ, 0.025, introMix);
    const finalShadowOp = THREE.MathUtils.lerp(pose.shadowOpacity, 0.16, introMix);
    const finalShadowScale = THREE.MathUtils.lerp(pose.shadowScale, 1.32, introMix);
    const finalLight = THREE.MathUtils.lerp(pose.lightIntensity, 0.25, introMix);

    if (canvasGroupRef.current) {
      canvasGroupRef.current.position.set(finalX, finalY, finalZ);
      canvasGroupRef.current.rotation.set(finalRotX, finalRotY, finalRotZ);
      canvasGroupRef.current.visible = pose.opacity > 0.005;
    }

    if (accentLightRef.current) {
      accentLightRef.current.intensity = finalLight;
    }

    motionStateRef.current.opacity = pose.opacity;
    motionStateRef.current.shadowOpacity = finalShadowOp;
    motionStateRef.current.shadowScale = finalShadowScale;
  });

  if (!product) {
    return null;
  }

  return (
    <group name="phase4-living-room-canvas">
      <pointLight
        ref={accentLightRef}
        position={[CANVAS_TARGET_POS.x, 3.15, 0.88]}
        color="#FFF3DC"
        intensity={reducedMotion ? 0.85 : 0.25}
        distance={4.8}
        decay={2}
      />

      <group
        ref={canvasGroupRef}
        position={[CANVAS_TARGET_POS.x, CANVAS_TARGET_POS.y, CANVAS_TARGET_POS.z]}
      >
        <CanvasFrame3D
          artworkUrl={product.imageUrl || ''}
          fallbackUrl={product.imageUrl ? product.fallbackImageUrl : ''}
          widthMeters={2.28}
          heightMeters={1.48}
          depthMeters={0.046}
          preserveAspect
          framed={false}
          motionStateRef={motionStateRef}
          castShadow={!lowPower}
        />
      </group>
    </group>
  );
}
