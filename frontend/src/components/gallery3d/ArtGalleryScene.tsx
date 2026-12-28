'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FramedCanvas3D } from './FramedCanvas3D';
import {
  getMarbleTextures,
  getPlasterWallTextures,
  getSoftHaloTexture,
  getWoodPlankTextures,
} from './proceduralTextures';
import { GALLERY_COLLECTION_SPOTS } from './showcaseCatalog';

interface ArtGallerySceneProps {
  progressRef: React.MutableRefObject<number>;
  lowPower?: boolean;
}

const BAY_PROGRESS_CENTERS = [0.66, 0.72, 0.77, 0.82, 0.87];

/**
 * Scene 3: Architectural Modern Luxury Art Gallery Hallway (z = -0.14 to -25.0, centered at x = +4.2).
 * Connects directly behind the Living Room travertine portal with marble floor, skylight coffers,
 * overhead museum track spotlights, and 5 staggered gallery collection bays.
 */
export function ArtGalleryScene({ progressRef, lowPower = false }: ArtGallerySceneProps) {
  const marble = useMemo(() => getMarbleTextures(3, 8), []);
  const plaster = useMemo(() => getPlasterWallTextures(6, 2), []);
  const oakTrim = useMemo(() => getWoodPlankTextures(2, 6), []);
  const haloTexture = useMemo(() => getSoftHaloTexture(), []);
  const bayGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const movingLightRef = useRef<THREE.PointLight | null>(null);

  useFrame(() => {
    const p = progressRef.current;

    if (movingLightRef.current) {
      const zPos = THREE.MathUtils.lerp(-4.5, -24.5, THREE.MathUtils.clamp((p - 0.6) / 0.3, 0, 1));
      movingLightRef.current.position.set(4.2, 3.65, zPos);
      movingLightRef.current.intensity = p > 0.56 ? 2.8 : 0.8;
    }

    GALLERY_COLLECTION_SPOTS.forEach((spot, idx) => {
      const group = bayGroupRefs.current[idx];
      if (!group) return;

      const targetCenter = BAY_PROGRESS_CENTERS[idx];
      const dist = Math.abs(p - targetCenter);
      const proximity = THREE.MathUtils.clamp(1 - dist / 0.14, 0, 1);
      // Smooth slight sculptural step-out along the wall normal when visitor focuses on the bay
      const normalStep = proximity * 0.065;
      const dx = Math.sin(spot.rotationY) * normalStep;
      const dz = Math.cos(spot.rotationY) * normalStep;
      group.position.set(spot.position[0] + dx, spot.position[1], spot.position[2] + dz);
    });
  });

  return (
    <group name="luxury-art-gallery">
      {/* Honed Calacatta Champagne Marble Floor across Gallery Wing (x: -0.4 to +8.8, z: -0.12 to -32.4) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4.2, -0.001, -16.25]} receiveShadow={!lowPower}>
        <planeGeometry args={[9.4, 32.4]} />
        <meshStandardMaterial
          map={marble.map}
          bumpMap={marble.bumpMap}
          bumpScale={0.004}
          roughnessMap={marble.roughnessMap}
          color="#EFE8DB"
          roughness={0.28}
          metalness={0.08}
        />
      </mesh>

      {/* Warm Oak Border Inlay Framing Gallery Promenade */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.72, 0.002, -16.25]}>
        <planeGeometry args={[0.24, 32.2]} />
        <meshStandardMaterial map={oakTrim.map} roughness={0.5} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[7.68, 0.002, -16.25]}>
        <planeGeometry args={[0.24, 32.2]} />
        <meshStandardMaterial map={oakTrim.map} roughness={0.5} />
      </mesh>

      {/* Gallery Ceiling & Recessed Daylight Skylight Bays */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[4.2, 4.85, -16.25]}>
        <planeGeometry args={[9.4, 32.4]} />
        <meshStandardMaterial color="#F7F2E8" roughness={0.95} />
      </mesh>
      {[-5.5, -11.5, -17.5, -23.5, -29.0].map((sz) => (
        <group key={sz} position={[4.2, 4.82, sz]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[3.4, 2.8]} />
            <meshBasicMaterial color="#FFFDF7" />
          </mesh>
          {/* Warm Plaster Light Cove Frame */}
          <mesh position={[-1.75, -0.06, 0]}>
            <boxGeometry args={[0.12, 0.14, 2.9]} />
            <meshStandardMaterial color="#E5DCCA" roughness={0.8} />
          </mesh>
          <mesh position={[1.75, -0.06, 0]}>
            <boxGeometry args={[0.12, 0.14, 2.9]} />
            <meshStandardMaterial color="#E5DCCA" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Left Gallery Wall (x = 0.2, warm museum cream plaster) */}
      <mesh position={[0.1, 2.425, -16.25]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.2, 4.85, 32.4]} />
        <meshStandardMaterial
          map={plaster.map}
          bumpMap={plaster.bumpMap}
          bumpScale={0.005}
          color="#F7F2E7"
          roughness={0.9}
        />
      </mesh>
      {/* Left Gallery Wall Shadow Baseboard Reveal */}
      <mesh position={[0.21, 0.08, -16.25]}>
        <boxGeometry args={[0.02, 0.16, 32.2]} />
        <meshStandardMaterial color="#D5C8B3" roughness={0.65} />
      </mesh>

      {/* Right Gallery Wall (x = 8.2, warm beige/cream museum plaster) */}
      <mesh position={[8.3, 2.425, -16.25]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.2, 4.85, 32.4]} />
        <meshStandardMaterial
          map={plaster.map}
          bumpMap={plaster.bumpMap}
          bumpScale={0.005}
          color="#EFE6D7"
          roughness={0.9}
        />
      </mesh>
      <mesh position={[8.19, 0.08, -16.25]}>
        <boxGeometry args={[0.02, 0.16, 32.2]} />
        <meshStandardMaterial color="#D5C8B3" roughness={0.65} />
      </mesh>

      {/* Architectural Dividing Gallery Piers adding Depth & Shadow Cadence */}
      {[-8.2, -16.2, -21.2].map((pz) => (
        <React.Fragment key={pz}>
          <mesh position={[0.42, 2.425, pz]} castShadow={!lowPower} receiveShadow={!lowPower}>
            <boxGeometry args={[0.46, 4.85, 0.42]} />
            <meshStandardMaterial color="#EBE1D0" roughness={0.85} />
          </mesh>
          <mesh position={[7.98, 2.425, pz]} castShadow={!lowPower} receiveShadow={!lowPower}>
            <boxGeometry args={[0.46, 4.85, 0.42]} />
            <meshStandardMaterial color="#EBE1D0" roughness={0.85} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Back Closure Behind Living Room Left Wing at z = -0.13 (cleanly matches portal x = +2.6) */}
      <mesh position={[1.35, 2.425, -0.14]}>
        <boxGeometry args={[2.5, 4.85, 0.06]} />
        <meshStandardMaterial color="#EFE6D6" roughness={0.9} />
      </mesh>

      {/* Black-Anodized Overhead Museum Track Rails & Cylindrical Spotlights */}
      <mesh position={[1.65, 4.72, -14.5]}>
        <boxGeometry args={[0.05, 0.05, 26.0]} />
        <meshStandardMaterial color="#1E2321" roughness={0.45} metalness={0.5} />
      </mesh>
      <mesh position={[6.75, 4.72, -14.5]}>
        <boxGeometry args={[0.05, 0.05, 26.0]} />
        <meshStandardMaterial color="#1E2321" roughness={0.45} metalness={0.5} />
      </mesh>

      {/* Dynamic Moving Museum Light Tracking Camera */}
      <pointLight
        ref={movingLightRef}
        position={[4.2, 3.65, -8]}
        color="#FFF3DF"
        intensity={1.5}
        distance={14}
        decay={1.5}
      />

      {/* Sculptural Travertine & Walnut Gallery Viewing Bench in Center Promenade */}
      <group position={[4.2, 0, -12.4]}>
        <mesh position={[0, 0.42, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <boxGeometry args={[0.78, 0.12, 2.4]} />
          <meshStandardMaterial map={marble.map} color="#ECE4D6" roughness={0.35} />
        </mesh>
        {[-0.85, 0.85].map((bz) => (
          <mesh key={bz} position={[0, 0.19, bz]} castShadow={!lowPower}>
            <boxGeometry args={[0.62, 0.36, 0.24]} />
            <meshStandardMaterial color="#3F2F21" roughness={0.55} />
          </mesh>
        ))}
      </group>

      {/* 5 Curated Gallery Wall Exhibits with Museum Ceiling Spotlights & Warm Glow Cones */}
      {GALLERY_COLLECTION_SPOTS.map((spot, idx) => {
        const isLeft = spot.position[0] < 4.2;
        const fixtureX = isLeft ? 1.65 : 6.75;
        return (
          <group key={spot.key}>
            {/* Ceiling Spotlight Fixture Can */}
            <group position={[fixtureX, 4.58, spot.position[2]]}>
              <mesh rotation={[0, 0, isLeft ? 0.55 : -0.55]}>
                <cylinderGeometry args={[0.055, 0.075, 0.22, 14]} />
                <meshStandardMaterial color="#232826" metalness={0.55} roughness={0.35} />
              </mesh>
              <mesh position={[isLeft ? -0.05 : 0.05, -0.09, 0]}>
                <sphereGeometry args={[0.038, 10, 10]} />
                <meshBasicMaterial color="#FFF7DF" />
              </mesh>
            </group>

            {/* Soft Radial Architectural Wall Wash Behind Artwork */}
            <mesh
              position={[
                spot.position[0] + Math.sin(spot.rotationY) * 0.008,
                spot.position[1] + 0.25,
                spot.position[2] + Math.cos(spot.rotationY) * 0.008,
              ]}
              rotation={[0, spot.rotationY, 0]}
            >
              <planeGeometry args={[3.4, 3.4]} />
              <meshBasicMaterial map={haloTexture} transparent opacity={0.55} depthWrite={false} />
            </mesh>

            {/* Framed Canvas Artwork */}
            <group
              ref={(el) => {
                bayGroupRefs.current[idx] = el;
              }}
              position={spot.position}
              rotation={[0, spot.rotationY, 0]}
            >
              <FramedCanvas3D
                artworkUrl={spot.imageUrl}
                fallbackUrl={spot.fallbackUrl}
                widthMeters={spot.sizeMeters[0]}
                heightMeters={spot.sizeMeters[1]}
                frameTone={spot.frameTone}
                castShadow={!lowPower}
              />
            </group>
          </group>
        );
      })}
    </group>
  );
}
