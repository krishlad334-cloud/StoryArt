'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FramedCanvas3D } from './FramedCanvas3D';
import { getMarbleTextures, getPlasterWallTextures, getSoftHaloTexture } from './proceduralTextures';
import type { ShowcaseArtwork } from './types';

interface FinalGallerySceneProps {
  artworks: ShowcaseArtwork[];
  progressRef: React.MutableRefObject<number>;
  lowPower?: boolean;
}

/**
 * Scene 4: Grand Exhibition Atrium Finale (z = -24 to -32.4, centered at x = +4.2).
 * Presents a museum wall trio over a sculpted marble plinth under warm architectural spotlights.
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
    const arrive = THREE.MathUtils.clamp((p - 0.8) / 0.14, 0, 1);
    const eased = arrive * arrive * (3 - 2 * arrive);

    if (atriumLightRef.current) {
      atriumLightRef.current.intensity = 1.1 + eased * 2.1;
    }
    if (trioGroupRef.current) {
      // Subtle monumental entrance depth glide as visitor reaches the grand atrium wall
      trioGroupRef.current.position.z = -31.88 + (1 - eased) * 0.25;
    }
  });

  return (
    <group name="final-gallery-atrium">
      {/* Expansive End Exhibition Feature Wall at z = -32.15 */}
      <mesh position={[4.2, 2.425, -32.18]} receiveShadow={!lowPower}>
        <boxGeometry args={[9.4, 4.85, 0.35]} />
        <meshStandardMaterial
          map={plaster.map}
          bumpMap={plaster.bumpMap}
          bumpScale={0.005}
          color="#F6F0E4"
          roughness={0.88}
        />
      </mesh>

      {/* Recessed Architectural Arch / Vertical Wood Fluted Panels Framing Atrium Wall */}
      <mesh position={[0.45, 2.425, -31.98]}>
        <boxGeometry args={[0.55, 4.85, 0.12]} />
        <meshStandardMaterial color="#DFD3BF" roughness={0.75} />
      </mesh>
      <mesh position={[7.95, 2.425, -31.98]}>
        <boxGeometry args={[0.55, 4.85, 0.12]} />
        <meshStandardMaterial color="#DFD3BF" roughness={0.75} />
      </mesh>

      {/* Overhead Brass Architectural Light Track & 3 Museum Spotlights */}
      <mesh position={[4.2, 4.7, -30.55]}>
        <boxGeometry args={[5.8, 0.05, 0.06]} />
        <meshStandardMaterial color="#232624" metalness={0.5} roughness={0.4} />
      </mesh>
      {[1.85, 4.2, 6.55].map((lx) => (
        <group key={lx} position={[lx, 4.55, -30.55]}>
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

      {/* Soft Feathered Architectural Wall Wash Behind Finale Artworks */}
      <mesh position={[4.2, 2.35, -31.99]}>
        <planeGeometry args={[7.4, 5.2]} />
        <meshBasicMaterial map={haloTexture} transparent opacity={0.62} depthWrite={false} />
      </mesh>

      <pointLight
        ref={atriumLightRef}
        position={[4.2, 3.6, -29.2]}
        color="#FFF2D6"
        intensity={2.2}
        distance={13}
        decay={1.4}
      />

      {/* Monumental Museum Trio Displayed on Final Exhibition Wall */}
      <group ref={trioGroupRef} position={[4.2, 2.08, -31.88]}>
        {/* Center Statement Canvas */}
        {primary && (
          <group position={[0, 0.06, 0]}>
            <FramedCanvas3D
              artworkUrl={primary.imageUrl}
              fallbackUrl={primary.fallbackUrl}
              widthMeters={2.25}
              heightMeters={1.58}
              frameTone="brass"
              castShadow={!lowPower}
            />
          </group>
        )}

        {/* Left Companion Collector Canvas */}
        {leftWork && (
          <group position={[-2.38, -0.02, 0]}>
            <FramedCanvas3D
              artworkUrl={leftWork.imageUrl}
              fallbackUrl={leftWork.fallbackUrl}
              widthMeters={1.38}
              heightMeters={1.68}
              frameTone="walnut"
              castShadow={!lowPower}
            />
          </group>
        )}

        {/* Right Companion Collector Canvas */}
        {rightWork && (
          <group position={[2.38, -0.02, 0]}>
            <FramedCanvas3D
              artworkUrl={rightWork.imageUrl}
              fallbackUrl={rightWork.fallbackUrl}
              widthMeters={1.38}
              heightMeters={1.68}
              frameTone="charcoal"
              castShadow={!lowPower}
            />
          </group>
        )}
      </group>

      {/* Low Museum Calacatta Marble Display Plinth Below the Showcase Wall */}
      <group position={[4.2, 0, -31.15]}>
        <mesh position={[0, 0.24, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <boxGeometry args={[4.4, 0.48, 0.72]} />
          <meshStandardMaterial map={marble.map} color="#ECE4D5" roughness={0.34} />
        </mesh>
        <mesh position={[-1.75, 0.66, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.09, 0.13, 0.36, 20]} />
          <meshStandardMaterial color="#B89B66" metalness={0.72} roughness={0.3} />
        </mesh>
        <mesh position={[1.75, 0.64, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.1, 0.14, 0.32, 20]} />
          <meshStandardMaterial color="#233730" roughness={0.55} />
        </mesh>
      </group>
    </group>
  );
}
