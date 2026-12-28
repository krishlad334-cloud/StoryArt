'use client';

import React from 'react';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { LivingRoomCanvasMount } from './LivingRoomCanvasMount';
import { RoomEnvironment } from './RoomEnvironment';
import { SofaModel } from './SofaModel';
import type { FeaturedCanvasProduct } from './types';

interface LivingRoomSceneProps {
  product?: FeaturedCanvasProduct | null;
  scrollStateRef?: React.MutableRefObject<{ u: number }>;
  totalProducts?: number;
  lowPower?: boolean;
  reducedMotion?: boolean;
  showPhase2Canvas?: boolean;
}

/**
 * Phase 1 + 2 + 3 + 4: Sunlit Modern Luxury Living Room 3D Environment with
 * scroll-controlled single canvas showcase mounted cleanly above the sofa.
 */
export function LivingRoomScene({
  product = null,
  scrollStateRef,
  totalProducts = 1,
  lowPower = false,
  reducedMotion = false,
  showPhase2Canvas = true,
}: LivingRoomSceneProps) {
  return (
    <group name="luxury-living-room">
      {/* Procedural Interior IBL Environment for Natural Glass, Wood & Brass Reflections */}
      <Environment resolution={lowPower ? 128 : 256} frames={1} environmentIntensity={0.62}>
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#FFF3D9"
          position={[8, 2.2, 3.2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[8, 4.2, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.15}
          color="#FFFBF2"
          position={[0.4, 5.2, 2.8]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[9, 7, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.55}
          color="#DFC9A8"
          position={[0.4, -2.5, 2.8]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[10, 8, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.75}
          color="#F2E9DB"
          position={[-6, 2.0, 2.8]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[7, 4, 1]}
        />
      </Environment>

      <RoomEnvironment lowPower={lowPower} />
      <SofaModel lowPower={lowPower} />
      {showPhase2Canvas && (
        <LivingRoomCanvasMount
          product={product}
          scrollStateRef={scrollStateRef}
          totalProducts={totalProducts}
          lowPower={lowPower}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Grounded Floor Contact Ambient Occlusion Beneath Sofa, Coffee Table & Planters */}
      {!lowPower && (
        <ContactShadows
          position={[0.35, 0.024, 2.6]}
          opacity={0.34}
          scale={11.5}
          blur={2.2}
          far={2.6}
          resolution={512}
          frames={1}
          color="#2B2118"
        />
      )}
    </group>
  );
}
