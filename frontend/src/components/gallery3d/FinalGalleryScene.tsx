'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CanvasFrame3D } from './CanvasFrame3D';
import { getMarbleTextures, getPlasterWallTextures, getSoftHaloTexture } from './proceduralTextures';
import type { ShowcaseArtwork } from './types';

interface FinalGallerySceneProps {
  artworks: ShowcaseArtwork[];
  progressRef: React.MutableRefObject<number>;
  lowPower?: boolean;
}

/**
 * Scene 4: Grand Exhibition Atrium Finale (centered at x = -4.0, end wall at z = -38.1).
 * Presents a dramatic 3-canvas museum exhibition triptych above a marble plinth under
 * warm architectural spotlights.
 */
export function FinalGalleryScene({
  artworks,
  progressRef,
  lowPower = false,
}: FinalGallerySceneProps) {
  const plaster = useMemo(() => getPlasterWallTextures(4, 2), []);
  const marble = useMemo(() => getMarbleTextures(3, 2), []);
  const haloTexture = useMemo(() => getSoftHaloTexture(), []);
  const atriumLightRef = useRef<THREE.PointLight | null>(null);
  const trioGroupRef = useRef<THREE.Group | null>(null);

  const primary = artworks[0];
  const leftWork = artworks[1] || artworks[0];
  const rightWork = artworks[2] || artworks[0];

  useFrame(() => {
    const p = progressRef.current;
    const arrive = THREE.MathUtils.clamp((p - 0.82) / 0.14, 0, 1);
    const eased = arrive * arrive * (3 - 2 * arrive);

    if (atriumLightRef.current) {
      atriumLightRef.current.intensity = 1.2 + eased * 2.2;
    }
    if (trioGroupRef.current) {
      trioGroupRef.current.position.z = -37.82 + (1 - eased) * 0.25;
    }
  });

  return (
    <group name="final-gallery-atrium">
      {/* Expansive End Exhibition Feature Wall at z = -38.1 */}
      <mesh position={[-4.0, 2.425, -38.12]} receiveShadow={!lowPower}>
        <boxGeometry args={[9.2, 4.85, 0.35]} />
        <meshStandardMaterial
          map={plaster.map}
          bumpMap={plaster.bumpMap}
          bumpScale={0.005}
          color="#F5EFE3"
          roughness={0.88}
        />
      </mesh>

      {/* Architectural Side Flanking Piers Framing Finale Wall */}
      <mesh position={[-7.65, 2.425, -37.9]}>
        <boxGeometry args={[0.55, 4.85, 0.14]} />
        <meshStandardMaterial color="#DFD3BF" roughness={0.75} />
      </mesh>
      <mesh position={[-0.35, 2.425, -37.9]}>
        <boxGeometry args={[0.55, 4.85, 0.14]} />
        <meshStandardMaterial color="#DFD3BF" roughness={0.75} />
      </mesh>

      {/* Overhead Museum Light Track & 3 Architectural Spotlights */}
      <mesh position={[-4.0, 4.7, -36.4]}>
        <boxGeometry args={[6.0, 0.05, 0.06]} />
        <meshStandardMaterial color="#232624" metalness={0.5} roughness={0.4} />
      </mesh>
      {[-6.25, -4.0, -1.75].map((lx) => (
        <group key={lx} position={[lx, 4.55, -36.4]}>
          <mesh rotation={[0.55, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 0.22, 16]} />
            <meshStandardMaterial color="#222725" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.09, -0.05]}>
            <sphereGeometry args={[0.04, 10, 10]} />
            <meshBasicMaterial color="#FFF7DE" />
          </mesh>
        </group>
      ))}

      {/* Soft Feathered Wall Wash Halo Behind Exhibition Wall */}
      <mesh position={[-4.0, 2.35, -37.92]}>
        <planeGeometry args={[7.8, 5.2]} />
        <meshBasicMaterial map={haloTexture} transparent opacity={0.62} depthWrite={false} />
      </mesh>

      <pointLight
        ref={atriumLightRef}
        position={[-4.0, 3.6, -34.8]}
        color="#FFF2D6"
        intensity={2.2}
        distance={14}
        decay={1.4}
      />

      {/* Monumental 3-Canvas Museum Triptych Displayed on Final Exhibition Wall */}
      <group ref={trioGroupRef} position={[-4.0, 2.08, -37.82]}>
        {primary && (
          <group position={[0, 0.04, 0]}>
            <CanvasFrame3D
              artworkUrl={primary.imageUrl}
              fallbackUrl="/images/showcase/portrait-gold-onyx-wave.jpg"
              widthMeters={1.76}
              heightMeters={2.05}
              frameTone="charcoal"
              castShadow={!lowPower}
            />
          </group>
        )}

        {leftWork && (
          <group position={[-2.18, 0.04, 0]}>
            <CanvasFrame3D
              artworkUrl="/images/showcase/portrait-golden-tree.jpg"
              fallbackUrl={leftWork.fallbackUrl}
              widthMeters={1.65}
              heightMeters={2.05}
              frameTone="charcoal"
              castShadow={!lowPower}
            />
          </group>
        )}

        {rightWork && (
          <group position={[2.18, 0.04, 0]}>
            <CanvasFrame3D
              artworkUrl="/images/showcase/portrait-riverside-gold.jpg"
              fallbackUrl={rightWork.fallbackUrl}
              widthMeters={1.65}
              heightMeters={2.05}
              frameTone="charcoal"
              castShadow={!lowPower}
            />
          </group>
        )}
      </group>

      {/* Low Museum Calacatta Marble Display Plinth Below the Triptych */}
      <group position={[-4.0, 0, -37.05]}>
        <mesh position={[0, 0.24, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <boxGeometry args={[4.6, 0.48, 0.72]} />
          <meshStandardMaterial map={marble.map} color="#ECE4D5" roughness={0.34} />
        </mesh>
        <mesh position={[-1.85, 0.66, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.09, 0.13, 0.36, 20]} />
          <meshStandardMaterial color="#B89B66" metalness={0.72} roughness={0.3} />
        </mesh>
        <mesh position={[1.85, 0.64, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.1, 0.14, 0.32, 20]} />
          <meshStandardMaterial color="#233730" roughness={0.55} />
        </mesh>
      </group>
    </group>
  );
}
