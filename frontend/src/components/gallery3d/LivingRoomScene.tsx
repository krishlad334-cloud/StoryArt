'use client';

import React, { lazy, Suspense } from 'react';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { LivingRoomCanvasMount } from './LivingRoomCanvasMount';
import { RoomEnvironment } from './RoomEnvironment';
import { SofaModel } from './SofaModel';
import type { FeaturedCanvasProduct, GalleryCollectionSection } from './types';

const ArtGalleryScene = lazy(() =>
  import('./ArtGalleryScene').then((mod) => ({ default: mod.ArtGalleryScene }))
);

interface LivingRoomSceneProps {
  product?: FeaturedCanvasProduct | null;
  collections?: GalleryCollectionSection[];
  scrollStateRef?: React.MutableRefObject<{ u: number; targetU?: number }>;
  totalProducts?: number;
  activeCollectionIndex?: number;
  inGalleryStage?: boolean;
  showGalleryArtworks?: boolean;
  lowPower?: boolean;
  reducedMotion?: boolean;
  showPhase2Canvas?: boolean;
}

/**
 * Unified Architectural 3D Showroom combining:
 * 1) Sunlit Modern Luxury Living Room (Phases 1-4)
 * 2) Connected Skylit Luxury Art Gallery Hall via the travertine archway portal (Phase 5)
 */
export function LivingRoomScene({
  product = null,
  collections = [],
  scrollStateRef,
  totalProducts = 1,
  activeCollectionIndex = -1,
  inGalleryStage = false,
  showGalleryArtworks = true,
  lowPower = false,
  reducedMotion = false,
  showPhase2Canvas = true,
}: LivingRoomSceneProps) {
  return (
    <group name="unified-storyart-showroom">
      {/* Procedural Interior & Gallery IBL Environment */}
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
          intensity={0.48}
          color="#F5F3EE"
          position={[-13.5, 5.8, -42]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[10, 72, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.55}
          color="#DFC9A8"
          position={[0.4, -2.5, 2.8]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[10, 8, 1]}
        />
      </Environment>

      {/* Living Room Zone */}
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

      {/* Phase 5 Luxury 3D Art Gallery Wing (lazy code-split until visitor scrolls or room settles) */}
      {collections.length > 0 && showGalleryArtworks && (
        <Suspense fallback={null}>
          <ArtGalleryScene
            collections={collections}
            activeCollectionIndex={activeCollectionIndex}
            inGalleryStage={inGalleryStage}
            showArtworks={showGalleryArtworks}
            lowPower={lowPower}
          />
        </Suspense>
      )}
    </group>
  );
}
